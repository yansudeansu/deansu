import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'

const repository = process.env.GITHUB_REPOSITORY

if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
  throw new Error('Expected GITHUB_REPOSITORY')
}

export function api(endpoint, args = []) {
  return JSON.parse(
    execFileSync('gh', ['api', `repos/${repository}/${endpoint}`, ...args], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    }),
  )
}

function branchTarget(branch, environment, directory) {
  const result = api(`branches/${branch}`)

  return {
    branch,
    environment,
    directory,
    commit: result.commit.sha,
    event: 'push',
  }
}

export function discoverTargets() {
  const targets = [
    branchTarget('master', 'stable', 'storybook'),
    branchTarget('develop', 'develop', 'storybook-develop'),
  ]

  const pages = api('pulls?state=open&per_page=100', ['--paginate', '--slurp'])

  for (const pull of pages.flat()) {
    if (
      pull.head.repo?.full_name !== repository ||
      !['master', 'develop'].includes(pull.base.ref)
    ) {
      continue
    }

    targets.push({
      branch: pull.head.ref,
      environment: `pr-${pull.number}`,
      directory: `storybook-previews/pr-${pull.number}`,
      commit: pull.head.sha,
      base: pull.base.sha,
      event: 'pull_request',
      number: pull.number,
    })
  }

  return targets
}

export function findSuccessfulRuns(target) {
  const result = api('actions/workflows/ci.yml/runs', [
    '--method',
    'GET',
    '-f',
    `branch=${target.branch}`,
    '-f',
    `head_sha=${target.commit}`,
    '-f',
    `event=${target.event}`,
    '-f',
    'status=success',
    '-F',
    'per_page=100',
  ])

  return result.workflow_runs.filter(
    (run) =>
      run.head_repository?.full_name === repository &&
      run.head_branch === target.branch &&
      run.head_sha === target.commit &&
      run.event === target.event &&
      run.status === 'completed' &&
      run.conclusion === 'success',
  )
}

export function findArtifacts(run) {
  const pages = api(`actions/runs/${run.id}/artifacts?per_page=100`, ['--paginate', '--slurp'])

  return pages
    .flatMap((page) => page.artifacts)
    .filter(
      (artifact) =>
        !artifact.expired &&
        artifact.size_in_bytes > 0 &&
        ['storybook-distribution', 'preview-decisions'].includes(artifact.name),
    )
}

function downloadArtifact(run, name, directory) {
  execFileSync(
    'gh',
    ['run', 'download', String(run.id), '--repo', repository, '--name', name, '--dir', directory],
    { stdio: 'pipe' },
  )
}

export function readPreviewDecision(target, run) {
  const directory = mkdtempSync(join(tmpdir(), 'deansu-preview-'))

  try {
    downloadArtifact(run, 'preview-decisions', directory)

    const path = join(directory, 'preview-decisions.json')
    const stat = lstatSync(path)

    if (!stat.isFile() || stat.size === 0 || stat.size > 4096) {
      return undefined
    }

    const decision = JSON.parse(readFileSync(path, 'utf8'))

    if (
      decision.number !== target.number ||
      decision.commit !== target.commit ||
      decision.base !== target.base ||
      typeof decision.website !== 'boolean' ||
      typeof decision.storybook !== 'boolean' ||
      (decision.websiteCommit !== undefined &&
        (typeof decision.websiteCommit !== 'string' ||
          !/^[a-f0-9]{40}$/.test(decision.websiteCommit)))
    ) {
      return undefined
    }

    return decision
  } catch {
    console.warn('Unavailable preview decision for run ' + run.id)
    return undefined
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

export function findPreviewDecision(target) {
  for (const run of findSuccessfulRuns(target)) {
    const artifacts = findArtifacts(run)

    if (!artifacts.some((artifact) => artifact.name === 'preview-decisions')) {
      continue
    }

    const decision = readPreviewDecision(target, run)

    if (decision) {
      return { decision, run, artifacts }
    }
  }

  return undefined
}

function resolvePublication(target) {
  for (const run of findSuccessfulRuns(target)) {
    const artifacts = findArtifacts(run)
    const hasArtifact = (name) => artifacts.some((artifact) => artifact.name === name)

    if (target.event === 'pull_request') {
      if (!hasArtifact('preview-decisions')) {
        continue
      }

      const decision = readPreviewDecision(target, run)

      if (!decision) {
        continue
      }

      if (!decision.storybook) {
        return { action: 'remove', run: run.id }
      }
    }

    if (hasArtifact('storybook-distribution')) {
      return { action: 'publish', run: run.id }
    }
  }

  return { action: 'retain' }
}

export function isPublished(directory, target) {
  try {
    const metadata = JSON.parse(readFileSync(join(directory, 'deployment.json'), 'utf8'))

    return (
      metadata.environment === target.environment &&
      metadata.commit === target.commit &&
      metadata.base === target.base
    )
  } catch {
    return false
  }
}

function distributionHash(directory) {
  const hash = createHash('sha256')

  function visit(relative = '') {
    const entries = readdirSync(join(directory, relative), {
      withFileTypes: true,
    }).sort((left, right) => left.name.localeCompare(right.name))

    for (const entry of entries) {
      const path = join(relative, entry.name)

      if (path === 'deployment.json') {
        continue
      }

      if (entry.isDirectory()) {
        visit(path)
      } else if (entry.isFile()) {
        hash.update(JSON.stringify(path))
        hash.update(
          createHash('sha256')
            .update(readFileSync(join(directory, path)))
            .digest(),
        )
      } else {
        throw new Error('Unexpected distribution entry: ' + path)
      }
    }
  }

  visit()
  return hash.digest('hex')
}

function reconcile(root, target, publication) {
  const destination = join(root, target.directory)

  if (publication.action === 'remove') {
    rmSync(destination, { recursive: true, force: true })
    return
  }

  if (publication.action !== 'publish' || isPublished(destination, target)) {
    return
  }

  mkdirSync(dirname(destination), { recursive: true })

  const staging = mkdtempSync(join(root, '.storybook-staging-'))
  const directory = join(staging, 'distribution')
  const previous = join(staging, 'previous')

  try {
    mkdirSync(directory)
    downloadArtifact({ id: publication.run }, 'storybook-distribution', directory)

    execFileSync(
      process.execPath,
      [
        join(import.meta.dirname, 'prepare-storybook.mjs'),
        directory,
        target.environment,
        target.commit,
        ...(target.base ? [target.base] : []),
      ],
      { stdio: 'pipe' },
    )

    if (existsSync(destination) && distributionHash(destination) === distributionHash(directory)) {
      writeFileSync(
        join(destination, 'deployment.json'),
        readFileSync(join(directory, 'deployment.json')),
      )

      console.log('Unchanged distribution: ' + target.environment)
      return
    }

    if (existsSync(destination)) {
      renameSync(destination, previous)
    }

    try {
      renameSync(directory, destination)
    } catch (error) {
      if (existsSync(previous)) {
        renameSync(previous, destination)
      }

      throw error
    }
  } finally {
    if (!existsSync(previous) || existsSync(destination)) {
      rmSync(staging, { recursive: true, force: true })
    }
  }
}

function removeClosedPreviews(root, targets) {
  const directory = join(root, 'storybook-previews')

  if (!existsSync(directory)) {
    return
  }

  const active = new Set(targets.map((target) => target.environment))

  for (const entry of readdirSync(directory)) {
    if (/^pr-[1-9][0-9]*$/.test(entry) && !active.has(entry)) {
      rmSync(join(directory, entry), { recursive: true, force: true })
      console.log('Removed closed preview: ' + entry)
    }
  }
}

if (import.meta.main) {
  const root = process.argv[2] ? resolve(process.argv[2]) : undefined
  const targets = discoverTargets()

  for (const target of targets) {
    try {
      const publication = resolvePublication(target)

      console.log(JSON.stringify({ ...target, ...publication }))

      if (root) {
        reconcile(root, target, publication)
      }
    } catch {
      if (!root || readdirSync(root).some((entry) => entry.startsWith('.storybook-staging-'))) {
        throw new Error('Unable to safely reconcile ' + target.environment)
      }

      console.warn('::warning::Unable to reconcile Storybook environment ' + target.environment)
    }
  }

  if (root) {
    removeClosedPreviews(root, targets)
  }
}
