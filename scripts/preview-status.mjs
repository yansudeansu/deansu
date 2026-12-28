import { join } from 'node:path'
import { URL } from 'node:url'
import { api, isPublished } from './reconcile-storybook.mjs'

export function websiteStatus(target, decision) {
  if (!decision) {
    return { status: 'pending' }
  }

  if (!decision.website) {
    return { status: 'unaffected' }
  }

  function findDeployments(commit) {
    return api(`deployments?sha=${commit}&environment=Preview&per_page=100`, [
      '--paginate',
      '--slurp',
    ])
      .flat()
      .filter(
        (deployment) =>
          deployment.sha === commit &&
          deployment.environment === 'Preview' &&
          deployment.creator?.login === 'vercel[bot]' &&
          Number.isSafeInteger(deployment.id) &&
          deployment.id > 0,
      )
  }

  let deployments = findDeployments(target.commit)

  if (
    deployments.length === 0 &&
    typeof decision.websiteCommit === 'string' &&
    /^[a-f0-9]{40}$/.test(decision.websiteCommit) &&
    decision.websiteCommit !== target.commit
  ) {
    const commits = api(`pulls/${target.number}/commits?per_page=100`, [
      '--paginate',
      '--slurp',
    ]).flat()

    if (commits.some((commit) => commit.sha === decision.websiteCommit)) {
      deployments = findDeployments(decision.websiteCommit)
    }
  }

  for (const deployment of deployments) {
    const statuses = api(`deployments/${deployment.id}/statuses?per_page=1`)

    const latest = statuses[0]

    if (!latest || latest.creator?.login !== 'vercel[bot]') {
      continue
    }

    if (latest.state === 'success') {
      try {
        const url = new URL(latest.environment_url)

        if (
          url.protocol === 'https:' &&
          url.hostname.endsWith('.vercel.app') &&
          !url.username &&
          !url.password &&
          !url.port &&
          url.pathname === '/' &&
          !url.search &&
          !url.hash
        ) {
          return { status: 'ready', url: url.href }
        }
      } catch {
        return { status: 'pending' }
      }
    }

    if (deployment.sha === target.commit && ['error', 'failure'].includes(latest.state)) {
      return { status: 'failed' }
    }

    return { status: 'pending' }
  }

  return { status: 'pending' }
}

export function storybookStatus(root, target, decision, live) {
  if (!decision) {
    return { status: 'pending' }
  }

  if (!decision.storybook) {
    return { status: 'unaffected' }
  }

  if (live && isPublished(join(root, target.directory), target)) {
    return {
      status: 'ready',
      url: `https://yansudeansu.github.io/deansu/${target.directory}/`,
    }
  }

  return { status: 'pending' }
}
