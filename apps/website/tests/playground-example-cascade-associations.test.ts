import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'

describe('Playground cross-module cascade associations', () => {
  it.each(['html', 'react', 'angular', 'vue', 'svelte'] as const)(
    'retains global and component stylesheet evidence in %s',
    async (framework) => {
      const workspace = await loadPlaygroundExample(framework)
      const update = await createPlaygroundAnalyzer({
        moduleStylesheetProfile: 'retained-static-imports',
      }).analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed analysis')
      }

      const project = update.result
      const entry = collectPlaygroundContextualTargets(project).find(
        ({ target }) => target.element.tagName === 'article',
      )

      if (!entry) {
        throw new Error('Expected authored article')
      }

      const sources = entry.association.occurrences.flatMap(({ occurrence }) =>
        occurrence.analysis.result.rules.map(({ location }) => location.uri),
      )

      expect(sources).toContain('playground:///styles/global.css')
      expect(sources).toContain('playground:///styles/tokens.css')
      expect(sources.some((uri) => uri.startsWith('playground:///src/components/'))).toBe(true)

      const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'color')

      if (framework !== 'html') {
        expect(project.moduleRelationships).toHaveLength(1)
        expect(project.moduleRelationships?.[0]?.targetUri).toBe(entry.target.context.ownerUri)
      }

      if (framework === 'html' || framework === 'react') {
        expect(ranking.status).toBe('established')
        expect(ranking.orderEstablished).toBe(true)
        expect(ranking.leading?.declaration.value.trim()).toBe('#2457a6')
        expect(ranking.lowerPriority).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              reason: 'specificity',
              candidate: expect.objectContaining({
                declaration: expect.objectContaining({ value: expect.stringContaining('#222') }),
              }),
            }),
          ]),
        )
        if (framework === 'react') {
          expect(entry.association.moduleStylesheetProfile).toBe('retained-static-imports')

          const global = ranking.lowerPriority.find(
            ({ candidate }) =>
              candidate.kind === 'stylesheet' &&
              candidate.declaration.location.uri === 'playground:///styles/global.css',
          )?.candidate

          if (!global || global.kind !== 'stylesheet') {
            throw new Error('Expected established lower-priority global declaration')
          }

          expect(global.applicability.selectorMatch).toBe('match')
          expect(global.applicability.association).toBe('match')
          expect(global.occurrence.relatedModuleUri).toBeDefined()
          expect(global.occurrence.moduleSequenceIndex).toBeDefined()
        }
      } else {
        expect(ranking.status).toBe('uncertain')
        expect(ranking.orderEstablished).toBe(false)

        const global = ranking.uncertain.find(
          (candidate) =>
            candidate.kind === 'stylesheet' &&
            candidate.declaration.location.uri === 'playground:///styles/global.css' &&
            candidate.declaration.value.trim() === '#222',
        )

        if (!global || global.kind !== 'stylesheet') {
          throw new Error('Expected potentially applicable global declaration')
        }

        expect(global.applicability.selectorMatch).toBe('match')
        expect(global.applicability.association).toBe('uncertain')
        expect(global.occurrence.relatedModuleUri).toBeDefined()
      }
    },
  )
})

it('excludes unrelated and scoped styles from cross-module associations', async () => {
  let workspace = createPlaygroundWorkspace()

  const files = [
    [
      'App.vue',
      `<script setup>
import Card from './Card.vue'
import './global.css'
</script>
<template><Card /></template>
<style scoped>
.card { color: purple; }
</style>`,
    ],
    [
      'Card.vue',
      `<script setup>
import Shared from './Shared.vue'
</script>
<template><article class="card"><Shared /></article></template>
<style scoped>
.card { color: blue; }
</style>`,
    ],
    [
      'Other.vue',
      `<script setup>
import Shared from './Shared.vue'
import './other.css'
</script>
<template><Shared /></template>`,
    ],
    ['Shared.vue', '<template><span>Shared content</span></template>'],
    ['global.css', '.card { color: #222; } .unrelated { color: orange; }'],
    ['other.css', '.card { color: green; }'],
  ] as const

  for (const [name, content] of files) {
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

  const sources = entry.association.occurrences.flatMap(({ occurrence }) =>
    occurrence.analysis.result.rules.map(({ location }) => location.uri),
  )

  expect(sources).toContain('playground:///global.css')
  expect(sources).toContain('playground:///Card.vue')
  expect(sources).not.toContain('playground:///other.css')
  expect(sources).not.toContain('playground:///App.vue')

  const { ranking } = inspectPlaygroundContextualProperty(update.result, entry, 'color')

  expect(ranking.uncertain.some(({ declaration }) => declaration.value.trim() === 'orange')).toBe(
    false,
  )

  expect(ranking.excluded.some(({ declaration }) => declaration.value.trim() === 'orange')).toBe(
    true,
  )
})
