import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function analyzeNotifications(missingDependency = false, competingWidth = false) {
  let workspace = createPlaygroundWorkspace()

  const files = [
    [
      'Dashboard.vue',
      `<script setup>
import Notification from './Notification.vue'
import './theme.css'
${missingDependency ? "import './Missing.vue'" : ''}
</script>
<template><Notification /></template>
<style scoped>
.notification { width: 999px; }
</style>`,
    ],
    [
      'Notification.vue',
      `<template>
  <aside class="notification">New message</aside>
</template>
<style scoped>
.notification { color: blue; }
</style>`,
    ],
    [
      'theme.css',
      `@import './dimensions.css';
.notification { width: 240px; }`,
    ],
    [
      'dimensions.css',
      competingWidth
        ? '.notification { height: 80px; width: 120px; }'
        : '.notification { height: 80px; }',
    ],
    [
      'Independent.vue',
      `<script setup>
import Notification from './Notification.vue'
import './independent.css'
</script>
<template><Notification /></template>`,
    ],
    ['independent.css', '.notification { width: 800px; }'],
    ['unused.css', '.notification { width: 900px; }'],
  ] as const

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  return update.result
}

describe('Static stylesheet inclusion independently of insertion order', () => {
  it('establishes retained global imports in an independently authored workspace', async () => {
    const project = await analyzeNotifications()

    const entry = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///Dashboard.vue',
      moduleStylesheetProfile: 'retained-static-imports',
    }).find(({ target }) => target.element.tagName === 'aside')

    if (!entry) {
      throw new Error('Expected authored notification element')
    }

    const globals = entry.association.occurrences.filter(
      ({ relatedModuleUri }) => relatedModuleUri !== undefined,
    )

    expect(globals).toHaveLength(2)

    for (const occurrence of globals) {
      expect(occurrence.association).toBe('established')
      expect(occurrence.moduleInclusionEstablished).toBe(true)
      expect(occurrence.moduleSequenceIndex).toBeUndefined()
    }

    const sources = entry.association.occurrences.flatMap(({ occurrence }) =>
      occurrence.analysis.result.rules.map(({ location }) => location.uri),
    )

    expect(sources).toContain('playground:///theme.css')
    expect(sources).toContain('playground:///dimensions.css')
    expect(sources).toContain('playground:///Notification.vue')
    expect(sources).not.toContain('playground:///Dashboard.vue')
    expect(sources).not.toContain('playground:///independent.css')
    expect(sources).not.toContain('playground:///unused.css')

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(ranking.leading?.declaration.value).toBe('240px')
    const leading = ranking.leading

    if (leading?.kind !== 'stylesheet') {
      throw new Error('Expected leading stylesheet declaration')
    }

    expect(leading.applicability.association).toBe('match')
    expect(ranking.orderEstablished).toBe(false)
    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
  })

  it('does not break equal-priority ties using established inclusion alone', async () => {
    const project = await analyzeNotifications(false, true)

    const entry = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///Dashboard.vue',
      moduleStylesheetProfile: 'retained-static-imports',
    }).find(({ target }) => target.element.tagName === 'aside')

    if (!entry) {
      throw new Error('Expected authored notification element')
    }

    const globals = entry.association.occurrences.filter(
      ({ relatedModuleUri }) => relatedModuleUri !== undefined,
    )

    expect(globals).toHaveLength(2)

    for (const occurrence of globals) {
      expect(occurrence.association).toBe('established')
      expect(occurrence.moduleInclusionEstablished).toBe(true)
      expect(occurrence.moduleSequenceIndex).toBeUndefined()
    }

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(entry.association.moduleStylesheetProfile).toBeUndefined()
    expect(ranking.status).toBe('uncertain')
    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.establishedOverrides).toEqual([])

    const candidates = [
      ranking.leading,
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.uncertain,
    ]

    expect(
      [...new Set(candidates.map((candidate) => candidate?.declaration.value.trim()))].sort(),
    ).toEqual(['120px', '240px'])
  })

  it('does not assume static stylesheet retention without a selected profile', async () => {
    const project = await analyzeNotifications()

    const entry = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///Dashboard.vue',
    }).find(({ target }) => target.element.tagName === 'aside')

    expect(entry).toBeDefined()

    const globals = entry?.association.occurrences.filter(
      ({ relatedModuleUri }) => relatedModuleUri !== undefined,
    )

    expect(globals).toHaveLength(2)
    expect(globals?.every(({ association }) => association === 'uncertain')).toBe(true)
  })

  it('preserves uncertainty when the application dependency graph is incomplete', async () => {
    const project = await analyzeNotifications(true)

    const entry = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///Dashboard.vue',
      moduleStylesheetProfile: 'retained-static-imports',
    }).find(({ target }) => target.element.tagName === 'aside')

    expect(entry).toBeDefined()

    expect(
      entry?.association.moduleStylesheetOrder?.limitations.map(({ reason }) => reason),
    ).toContain('unresolved-module-reference')

    const globals = entry?.association.occurrences.filter(
      ({ relatedModuleUri }) => relatedModuleUri !== undefined,
    )

    expect(globals).toHaveLength(2)
    expect(globals?.every(({ association }) => association === 'uncertain')).toBe(true)
  })
})
