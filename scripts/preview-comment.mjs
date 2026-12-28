import { api } from './reconcile-storybook.mjs'

const marker = '<!-- deansu-previews -->'

function describePreview(preview) {
  switch (preview.status) {
    case 'ready':
      return `[Open preview](${preview.url})`
    case 'unaffected':
      return 'Not affected'
    case 'failed':
      return 'Deployment failed'
    case 'closed':
      return 'Closed'
    default:
      return 'Awaiting preview'
  }
}

export function renderComment(website, storybook) {
  return [
    marker,
    '### Deansu previews',
    '',
    '| Environment | Status |',
    '| --- | --- |',
    `| Website | ${describePreview(website)} |`,
    `| Storybook | ${describePreview(storybook)} |`,
    '',
    'Preview availability follows the changes in this pull request.',
  ].join('\n')
}

export function updateComment(number, body, create = true) {
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new Error('Invalid pull request number')
  }

  const comments = api(`issues/${number}/comments?per_page=100`, ['--paginate', '--slurp']).flat()

  const existing = comments.find(
    (comment) => comment.user?.login === 'github-actions[bot]' && comment.body?.startsWith(marker),
  )

  if (existing) {
    if (existing.body !== body) {
      api(`issues/comments/${existing.id}`, ['--method', 'PATCH', '-f', `body=${body}`])
    }
  } else if (create) {
    api(`issues/${number}/comments`, ['--method', 'POST', '-f', `body=${body}`])
  }
}
