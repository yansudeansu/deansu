import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function inspect(styles: string, additional: Record<string, string> = {}) {
  let workspace = createPlaygroundWorkspace()

  for (const [name, content] of Object.entries({
    'Card.vue': `<template><article class="card">Release status</article></template>
${styles}`,
    ...additional,
  })) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  const entry = collectPlaygroundContextualTargets(update.result).find(
    ({ target }) => target.element.tagName === 'article',
  )

  if (!entry) {
    throw new Error('Expected authored article')
  }

  return {
    ranking: inspectPlaygroundContextualProperty(update.result, entry, 'width').ranking,
    property: presentPlaygroundCascade(update.result)
      .find(({ label }) => label === 'article.card')
      ?.properties.find(({ name }) => name === 'width'),
  }
}

describe('Established individual declaration overrides', () => {
  it('establishes lower specificity independently of unresolved runtime order', async () => {
    const { ranking, property } = await inspect(`<style>
.card { width: 200px; }
article.card { width: 300px; }
.card:hover { width: 400px; }
</style>`)

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.status).toBe('uncertain')
    expect(ranking.establishedOverrides).toHaveLength(1)

    expect(ranking.establishedOverrides?.[0]).toMatchObject({
      reason: 'specificity',
      declarationWide: true,
      candidate: { declaration: { value: '200px' } },
      overriding: { declaration: { value: '300px' } },
    })

    expect(property?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: '200px', kind: 'lower' }),
        expect.objectContaining({ value: '400px', kind: 'neutral' }),
      ]),
    )
  })

  it('establishes source order within one stylesheet', async () => {
    const { ranking } = await inspect(`<style>
.card { width: 200px; }
.card { width: 300px; }
</style>`)

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.establishedOverrides?.map(({ reason }) => reason)).toEqual(['source-order'])
  })

  it('does not establish tied priority across separate stylesheets', async () => {
    const { ranking } = await inspect(`<style>
.card { width: 200px; }
</style>
<style>
.card { width: 300px; }
</style>`)

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.establishedOverrides).toEqual([])
  })

  it('establishes local ordering for identical component-scoped selectors', async () => {
    const { ranking } = await inspect(`<style scoped>
.card { width: 200px; }
.card { width: 300px; }
</style>`)

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.establishedOverrides?.map(({ reason }) => reason)).toEqual(['source-order'])
  })

  it('preserves independent conditional selector alternatives', async () => {
    const { ranking } = await inspect(`<style>
.card, .card:hover { width: 200px; }
article.card { width: 300px; }
</style>`)

    expect(ranking.conditional.length).toBeGreaterThan(0)
    expect(ranking.establishedOverrides).toEqual([])
  })

  it('establishes ineffectiveness regardless of a related global stylesheet inclusion', async () => {
    const { ranking, property } = await inspect(
      `<style>
article.card { width: 300px; }
</style>`,
      {
        'App.vue': `<script setup>
import Card from './Card.vue'
import './global.css'
</script>
<template><Card /></template>`,
        'global.css': '.card { width: 200px; }',
      },
    )

    expect(ranking.uncertain.some(({ declaration }) => declaration.value.trim() === '200px')).toBe(
      true,
    )

    expect(ranking.establishedOverrides?.map(({ reason }) => reason)).toEqual(['specificity'])

    expect(property?.declarations).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: '200px', kind: 'lower' })]),
    )
  })
})
