import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

const conditional = `
@media (min-width: 40rem) {
  .notification { color: red; }
}
`

const unconditional = '.notification { color: blue; }'

async function inspect(styles: readonly string[]) {
  const workspace = addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'Notification.vue',
    `<template>
  <aside class="notification">Changes saved</aside>
</template>
${styles.map((style) => `<style>${style}</style>`).join('\n')}`,
  )

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed notification analysis')
  }

  const entry = collectPlaygroundContextualTargets(update.result).find(
    ({ target }) => target.element.tagName === 'aside',
  )

  if (!entry) {
    throw new Error('Expected authored notification element')
  }

  return inspectPlaygroundContextualProperty(update.result, entry, 'color').ranking
}

describe('Conditional source order within framework stylesheets', () => {
  it('establishes that an earlier conditional rule cannot override a later equal-priority rule', async () => {
    const ranking = await inspect([`${conditional}\n${unconditional}`])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.leading?.declaration.value).toBe('blue')
    expect(ranking.conditionalComparisons).toHaveLength(1)

    expect(ranking.conditionalComparisons[0]).toMatchObject({
      candidate: { declaration: { value: 'red' } },
      couldOverride: false,
      reason: 'source-order',
    })
  })

  it('preserves the potential override from a later conditional rule', async () => {
    const ranking = await inspect([`${unconditional}\n${conditional}`])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.leading?.declaration.value).toBe('blue')
    expect(ranking.conditionalComparisons).toHaveLength(1)

    expect(ranking.conditionalComparisons[0]).toMatchObject({
      candidate: { declaration: { value: 'red' } },
      couldOverride: true,
      reason: 'source-order',
    })
  })

  it('preserves unresolved ordering across separate stylesheet occurrences', async () => {
    const ranking = await inspect([conditional, unconditional])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.leading?.declaration.value).toBe('blue')
    expect(ranking.conditionalComparisons).toHaveLength(1)

    expect(ranking.conditionalComparisons[0]).toMatchObject({
      candidate: { declaration: { value: 'red' } },
      couldOverride: true,
      reason: 'unresolved-source-order',
    })
  })
})
