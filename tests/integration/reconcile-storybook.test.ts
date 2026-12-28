import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, '../../scripts/reconcile-storybook.mjs')
const repository = 'fixture/deansu'
const commit = 'a'.repeat(40)
const base = 'b'.repeat(40)

let root: string
let publication: string

function reconcile(mode: string) {
  return execFileSync(process.execPath, [script, publication], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PATH: join(root, 'bin') + ':' + process.env.PATH,
      GITHUB_REPOSITORY: repository,
      FIXTURE_MODE: mode,
    },
  })
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'deansu-reconcile-'))
  publication = join(root, 'pages')

  mkdirSync(publication)
  mkdirSync(join(root, 'bin'))

  writeFileSync(
    join(root, 'bin', 'gh'),
    `#!/usr/bin/env node
const fs = require('node:fs')
const path = require('node:path')
const args = process.argv.slice(2)
const mode = process.env.FIXTURE_MODE
const repository = '${repository}'
const commit = ['new-revision', 'invalid-pr'].includes(mode) ? 'c'.repeat(40) : '${commit}'
const base = '${base}'

function output(value) {
  console.log(JSON.stringify(value))
}

if (args[0] === 'api') {
  const endpoint = args[1]

  if (endpoint.includes('/branches/')) {
    output({ commit: { sha: commit } })
  } else if (endpoint.includes('/pulls?')) {
    output(mode === 'closed' ? [[]] : [[{
      number: 123,
      head: {
        ref: 'feature',
        sha: commit,
        repo: { full_name: repository },
      },
      base: { ref: 'develop', sha: base },
    }]])
  } else if (endpoint.includes('/workflows/ci.yml/runs')) {
    const branch = args.find(arg => arg.startsWith('branch=')).slice(7)

    output({ workflow_runs: [{
      id: branch === 'feature' ? 3 : branch === 'master' ? 1 : 2,
      head_repository: { full_name: repository },
      head_branch: branch,
      head_sha: commit,
      event: branch === 'feature' ? 'pull_request' : 'push',
      status: 'completed',
      conclusion: 'success',
    }] })
  } else if (endpoint.includes('/issues/123/comments?')) {
    const comments = [{
      id: 1,
      user: { login: 'vercel[bot]' },
      body: '<!-- deansu-previews -->',
    }]

    if (mode !== 'create-comment') {
      comments.push({
        id: 2,
        user: { login: 'github-actions[bot]' },
        body: mode === 'unchanged-comment'
          ? '<!-- deansu-previews --> Current'
          : '<!-- deansu-previews --> Previous',
      })
    }

    output([comments])
  } else if (
    endpoint.endsWith('/issues/123/comments') ||
    endpoint.endsWith('/issues/comments/2')
  ) {
    fs.writeFileSync(
      process.env.FIXTURE_COMMENT,
      JSON.stringify(args),
    )
    output({})
  } else if (endpoint.includes('/pulls/123/commits?')) {
    output([[{ sha: commit }, {
      sha: mode === 'reuse-unrelated' ? 'd'.repeat(40) : 'c'.repeat(40),
    }]])
  } else if (endpoint.includes('/deployments?')) {
    const requested = new URLSearchParams(endpoint.split('?')[1]).get('sha')
    const reuse = mode.startsWith('reuse-')
    const missing = mode === 'pending' ||
      (reuse && mode !== 'reuse-current' && requested === commit)

    output(missing ? [[]] : [[{
      id: 42,
      sha: requested,
      environment: mode === 'wrong-environment' ? 'Production' : 'Preview',
      creator: {
        login: ['untrusted', 'reuse-untrusted'].includes(mode)
          ? 'other[bot]' : 'vercel[bot]',
      },
    }]])
  } else if (endpoint.includes('/deployments/42/statuses?')) {
    output([{
      state: ['failed', 'reuse-failed', 'reuse-current'].includes(mode)
        ? 'failure' : 'success',
      creator: {
        login: mode === 'untrusted-status' ? 'other[bot]' : 'vercel[bot]',
      },
      environment_url: {
        'unsafe-url': 'https://example.com/',
        'unsafe-protocol': 'http://deansu-preview.vercel.app/',
        'unsafe-credentials': 'https://user:fixture@deansu-preview.vercel.app/',
        'unsafe-port': 'https://deansu-preview.vercel.app:8443/',
        'unsafe-path': 'https://deansu-preview.vercel.app/unexpected',
        'unsafe-query': 'https://deansu-preview.vercel.app/?example=fixture',
        'unsafe-fragment': 'https://deansu-preview.vercel.app/#unexpected',
      }[mode] ?? 'https://deansu-preview.vercel.app/',
    }])
  } else if (endpoint.includes('/artifacts?')) {
    const names = mode === 'missing'
      ? []
      : ['storybook-distribution', 'preview-decisions']

    output([{ artifacts: names.map(name => ({
      name,
      expired: false,
      size_in_bytes: 100,
    })) }])
  } else {
    process.exit(1)
  }
} else if (args[0] === 'run' && args[1] === 'download') {
  const name = args[args.indexOf('--name') + 1]
  const directory = args[args.indexOf('--dir') + 1]

  if (name === 'preview-decisions') {
    const file = path.join(directory, 'preview-decisions.json')
    const invalid = ['decision-symlink', 'decision-empty', 'decision-oversized'].includes(mode)
    const decision = JSON.stringify({
      number: 123,
      commit,
      base: mode === 'stale' ? commit : base,
      website: true,
      storybook: mode !== 'unaffected' && !invalid,
    })

    if (mode === 'decision-symlink') {
      const target = path.join(directory, 'linked-decision.json')
      fs.writeFileSync(target, decision)
      fs.symlinkSync(target, file)
    } else if (mode === 'decision-empty') {
      fs.writeFileSync(file, '')
    } else if (mode === 'decision-oversized') {
      fs.writeFileSync(file, decision + ' '.repeat(4096))
    } else {
      fs.writeFileSync(file, decision)
    }
  } else {
    for (const file of ['index.html', 'iframe.html']) {
      fs.writeFileSync(
        path.join(directory, file),
        '<html><head><title>Storybook</title></head><body></body></html>',
      )
    }

    for (const file of [
      'index.json',
      'LICENSE',
      'THIRD-PARTY-LICENSES.txt',
      'bundled-licenses.json',
    ]) {
      const invalid = mode === 'invalid' ||
        (mode === 'invalid-pr' && args[2] === '3')

      if (!invalid || file !== 'LICENSE') {
        fs.writeFileSync(path.join(directory, file), 'Fixture')
      }
    }
  }
} else {
  process.exit(1)
}
`,
    { mode: 0o755 },
  )
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('Storybook deployment reconciliation', () => {
  it('publishes stable, development and affected PR distributions', () => {
    reconcile('affected')

    for (const directory of ['storybook', 'storybook-develop', 'storybook-previews/pr-123']) {
      expect(existsSync(join(publication, directory, 'index.html'))).toBe(true)
      expect(existsSync(join(publication, directory, 'LICENSE'))).toBe(true)
    }
  })

  it('skips distributions already published for the same revision', () => {
    reconcile('affected')

    const file = join(publication, 'storybook', 'index.html')
    writeFileSync(file, 'Existing distribution')

    reconcile('affected')

    expect(readFileSync(file, 'utf8')).toBe('Existing distribution')
  })

  it('reuses identical distributions across source revisions', () => {
    reconcile('affected')

    const result = reconcile('new-revision')

    for (const environment of ['stable', 'develop', 'pr-123']) {
      expect(result).toContain('Unchanged distribution: ' + environment)
    }

    const metadata = JSON.parse(
      readFileSync(join(publication, 'storybook/deployment.json'), 'utf8'),
    )

    expect(metadata.commit).toBe('c'.repeat(40))
  })

  it('retains existing previews when artifacts are unavailable', () => {
    reconcile('affected')
    reconcile('missing')

    expect(existsSync(join(publication, 'storybook-previews/pr-123/index.html'))).toBe(true)
  })

  it.each(['decision-symlink', 'decision-empty', 'decision-oversized'])(
    'retains existing previews when decision artifacts are invalid: %s',
    (mode) => {
      reconcile('affected')

      const file = join(publication, 'storybook-previews/pr-123/deployment.json')
      const original = readFileSync(file, 'utf8')

      reconcile(mode)

      expect(readFileSync(file, 'utf8')).toBe(original)
      expect(existsSync(join(publication, 'storybook-previews/pr-123/index.html'))).toBe(true)
    },
  )

  it('removes explicitly unaffected PR previews', () => {
    reconcile('affected')
    reconcile('unaffected')

    expect(existsSync(join(publication, 'storybook-previews/pr-123'))).toBe(false)
    expect(existsSync(join(publication, 'storybook/index.html'))).toBe(true)
  })

  it('retains previews when the PR decision has an outdated base', () => {
    reconcile('affected')
    reconcile('stale')

    expect(existsSync(join(publication, 'storybook-previews/pr-123/index.html'))).toBe(true)
  })

  it('removes closed PR previews without removing persistent environments', () => {
    reconcile('affected')
    reconcile('closed')

    expect(existsSync(join(publication, 'storybook-previews/pr-123'))).toBe(false)
    expect(existsSync(join(publication, 'storybook/index.html'))).toBe(true)
    expect(existsSync(join(publication, 'storybook-develop/index.html'))).toBe(true)
  })

  it('isolates invalid PR distributions from persistent environments', () => {
    reconcile('affected')
    reconcile('invalid-pr')

    for (const directory of ['storybook', 'storybook-develop']) {
      const metadata = JSON.parse(
        readFileSync(join(publication, directory, 'deployment.json'), 'utf8'),
      )

      expect(metadata.commit).toBe('c'.repeat(40))
    }

    const preview = JSON.parse(
      readFileSync(join(publication, 'storybook-previews/pr-123/deployment.json'), 'utf8'),
    )

    expect(preview.commit).toBe(commit)
  })

  it('preserves an existing distribution when its replacement is invalid', () => {
    reconcile('affected')

    const directory = join(publication, 'storybook')
    const file = join(directory, 'index.html')
    const original = readFileSync(file, 'utf8')

    rmSync(join(directory, 'deployment.json'))

    reconcile('invalid')
    expect(readFileSync(file, 'utf8')).toBe(original)
    expect(existsSync(join(directory, 'LICENSE'))).toBe(true)
  })
})

describe('Preview status resolution', () => {
  function statuses(mode: string, affected = true, live = true) {
    const statusScript = resolve(import.meta.dirname, '../../scripts/preview-status.mjs')

    return JSON.parse(
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `
            import { websiteStatus, storybookStatus } from ${JSON.stringify(statusScript)}

            const target = {
              number: 123,
              environment: 'pr-123',
              directory: 'storybook-previews/pr-123',
              commit: '${commit}',
              base: '${base}',
            }

            const decision = {
              website: ${affected},
              storybook: ${affected},
              websiteCommit: ${JSON.stringify(
                mode === 'reuse-invalid'
                  ? 'invalid'
                  : mode.startsWith('reuse-')
                    ? 'c'.repeat(40)
                    : undefined,
              )},
            }

            console.log(JSON.stringify({
              website: websiteStatus(target, decision),
              storybook: storybookStatus(
                ${JSON.stringify(publication)}, target, decision, ${live}
              ),
            }))
          `,
        ],
        {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env,
            PATH: join(root, 'bin') + ':' + process.env.PATH,
            GITHUB_REPOSITORY: repository,
            FIXTURE_MODE: mode,
          },
        },
      ),
    )
  }

  it('reports verified previews as ready', () => {
    reconcile('affected')

    expect(statuses('affected')).toEqual({
      website: {
        status: 'ready',
        url: 'https://deansu-preview.vercel.app/',
      },
      storybook: {
        status: 'ready',
        url: 'https://yansudeansu.github.io/deansu/storybook-previews/pr-123/',
      },
    })
  })

  it('reports unaffected previews without links', () => {
    expect(statuses('affected', false)).toEqual({
      website: { status: 'unaffected' },
      storybook: { status: 'unaffected' },
    })
  })

  it.each([
    'pending',
    'untrusted',
    'untrusted-status',
    'wrong-environment',
    'unsafe-url',
    'unsafe-protocol',
    'unsafe-credentials',
    'unsafe-port',
    'unsafe-path',
    'unsafe-query',
    'unsafe-fragment',
  ])('does not expose unverified website previews: %s', (mode) => {
    expect(statuses(mode).website).toEqual({ status: 'pending' })
  })

  it('reuses a verified deployment from the current PR history', () => {
    expect(statuses('reuse-ready').website).toEqual({
      status: 'ready',
      url: 'https://deansu-preview.vercel.app/',
    })
  })

  it.each(['reuse-invalid', 'reuse-unrelated', 'reuse-untrusted', 'reuse-failed'])(
    'does not reuse invalid or unavailable deployments: %s',
    (mode) => {
      expect(statuses(mode).website).toEqual({ status: 'pending' })
    },
  )

  it('prefers the current deployment over an older reusable deployment', () => {
    expect(statuses('reuse-current').website).toEqual({ status: 'failed' })
  })

  it('reports failed website deployments', () => {
    expect(statuses('failed').website).toEqual({ status: 'failed' })
  })

  it('does not report unpublished Storybook distributions as ready', () => {
    expect(statuses('affected').storybook).toEqual({ status: 'pending' })
  })

  it('waits until the Storybook publication is live', () => {
    reconcile('affected')

    expect(statuses('affected', true, false).storybook).toEqual({
      status: 'pending',
    })
  })
})

describe('Preview comments', () => {
  function comment(mode: string, create = true) {
    const commentScript = resolve(import.meta.dirname, '../../scripts/preview-comment.mjs')
    const output = join(root, 'comment.json')

    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
          import { updateComment } from ${JSON.stringify(commentScript)}
          updateComment(123, '<!-- deansu-previews --> Current', ${create})
        `,
      ],
      {
        env: {
          ...process.env,
          PATH: join(root, 'bin') + ':' + process.env.PATH,
          GITHUB_REPOSITORY: repository,
          FIXTURE_MODE: mode,
          FIXTURE_COMMENT: output,
        },
      },
    )

    return existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : undefined
  }

  it('creates a comment without modifying another bot comment', () => {
    expect(comment('create-comment')).toContain('POST')
  })

  it('updates the existing preview comment', () => {
    const result = comment('update-comment')

    expect(result).toContain('PATCH')
    expect(result).toContain('repos/fixture/deansu/issues/comments/2')
  })

  it('avoids updating unchanged comments', () => {
    expect(comment('unchanged-comment')).toBeUndefined()
  })

  it('avoids creating comments for closed pull requests', () => {
    expect(comment('create-comment', false)).toBeUndefined()
  })
})
