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

  const deployments = api(`deployments?sha=${target.commit}&per_page=100`, [
    '--paginate',
    '--slurp',
  ])
    .flat()
    .filter(
      (deployment) =>
        deployment.sha === target.commit && deployment.creator?.login === 'vercel[bot]',
    )

  for (const deployment of deployments) {
    const statuses = api(`deployments/${deployment.id}/statuses?per_page=1`)

    const latest = statuses[0]

    if (!latest) {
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

    if (['error', 'failure'].includes(latest.state)) {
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
