import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { api, discoverTargets, findPreviewDecision } from './reconcile-storybook.mjs'
import { websiteStatus, storybookStatus } from './preview-status.mjs'
import { renderComment, updateComment } from './preview-comment.mjs'

const root = resolve(process.argv[2] ?? '.publication')

function isLive() {
  const marker = join(root, 'publication.txt')

  if (!existsSync(marker)) {
    return false
  }

  try {
    const expected = readFileSync(marker, 'utf8').trim()

    if (!/^[a-f0-9]{64}$/.test(expected)) {
      return false
    }

    const actual = execFileSync(
      'curl',
      [
        '--fail',
        '--silent',
        '--show-error',
        '--max-time',
        '30',
        `https://yansudeansu.github.io/deansu/publication.txt?run=${process.env.GITHUB_RUN_ID ?? Date.now()}`,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim()

    return expected === actual
  } catch {
    return false
  }
}

const live = isLive()

for (const target of discoverTargets()) {
  if (target.event !== 'pull_request') {
    continue
  }

  try {
    const decision = findPreviewDecision(target)?.decision
    const website = websiteStatus(target, decision)
    const storybook = storybookStatus(root, target, decision, live)

    const pull = api(`pulls/${target.number}`)

    if (pull.state === 'open' && pull.head.sha === target.commit && pull.base.sha === target.base) {
      updateComment(target.number, renderComment(website, storybook))
    }
  } catch {
    console.warn(`::warning::Unable to update preview comment for PR ${target.number}`)
  }
}

const closed = new Set(
  api('pulls?state=closed&sort=updated&direction=desc&per_page=10').map((pull) => pull.number),
)

const eventNumber = Number(process.env.CLOSED_PR_NUMBER)

if (Number.isSafeInteger(eventNumber) && eventNumber > 0) {
  closed.add(eventNumber)
}

for (const number of closed) {
  try {
    const pull = api(`pulls/${number}`)

    if (pull.state === 'closed') {
      const status = { status: 'closed' }

      updateComment(number, renderComment(status, status), false)
    }
  } catch {
    console.warn(`::warning::Unable to close preview comment for PR ${number}`)
  }
}
