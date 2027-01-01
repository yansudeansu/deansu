import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  setPlaygroundApplicationEntry,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

async function analyze(workspace: PlaygroundWorkspace) {
  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  return update.result
}

describe('Explicit playground application contexts', () => {
  it.each([
    ['html', 'src/index.html'],
    ['react', 'src/App.tsx'],
    ['angular', 'src/app.component.ts'],
    ['vue', 'src/App.vue'],
    ['svelte', 'src/App.svelte'],
  ] as const)('retains the native Card target through the %s entry', async (framework, entry) => {
    const project = await analyze(await loadPlaygroundExample(framework))
    const applicationEntryUri = `playground:///${entry}`

    expect(project.applicationEntryUri).toBe(applicationEntryUri)

    const targets = collectPlaygroundContextualTargets(project)

    const article = targets.find(({ target }) => target.element.tagName === 'article')

    expect(article).toBeDefined()
    expect(article?.association.applicationEntryUri).toBe(applicationEntryUri)

    const sources = article?.association.occurrences.flatMap(({ occurrence }) =>
      occurrence.analysis.result.rules.map(({ location }) => location.uri),
    )

    expect(sources).toContain('playground:///styles/global.css')
    expect(sources).toContain('playground:///styles/tokens.css')
  })

  it('keeps independent applications separate when they share a component', async () => {
    let workspace = createPlaygroundWorkspace()

    const files = [
      [
        'App.vue',
        `<script setup>
import Card from './Card.vue'
import './global.css'
</script>
<template><main><Card /></main></template>`,
      ],
      [
        'Admin.vue',
        `<script setup>
import Card from './Card.vue'
import './admin.css'
</script>
<template><aside><Card /></aside></template>`,
      ],
      [
        'Card.vue',
        `<template><article class="card">Card</article></template>
<style scoped>
.card { color: blue; }
</style>`,
      ],
      ['global.css', '.card { color: red; }'],
      ['admin.css', '.card { color: green; }'],
    ] as const

    for (const [name, content] of files) {
      workspace = addPlaygroundFile(workspace, null, name, content)
    }

    const project = await analyze(workspace)

    const app = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///App.vue',
    })

    const admin = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///Admin.vue',
    })

    function getSources(targets: ReturnType<typeof collectPlaygroundContextualTargets>) {
      const article = targets.find(({ target }) => target.element.tagName === 'article')

      if (!article) {
        throw new Error('Expected authored Card article')
      }

      return article.association.occurrences.flatMap(({ occurrence }) =>
        occurrence.analysis.result.rules.map(({ location }) => location.uri),
      )
    }

    expect(getSources(app)).toContain('playground:///global.css')
    expect(getSources(app)).toContain('playground:///Card.vue')
    expect(getSources(app)).not.toContain('playground:///admin.css')

    expect(getSources(admin)).toContain('playground:///admin.css')
    expect(getSources(admin)).toContain('playground:///Card.vue')
    expect(getSources(admin)).not.toContain('playground:///global.css')

    expect(app.some(({ target }) => target.context.ownerUri === 'playground:///Admin.vue')).toBe(
      false,
    )

    expect(admin.some(({ target }) => target.context.ownerUri === 'playground:///App.vue')).toBe(
      false,
    )

    const unselected = collectPlaygroundContextualTargets(project)

    expect(getSources(unselected)).toContain('playground:///global.css')
    expect(getSources(unselected)).toContain('playground:///admin.css')

    expect(
      collectPlaygroundContextualTargets(project, {
        applicationEntryUri: 'playground:///Missing.vue',
      }),
    ).toEqual([])
  })

  it('keeps independent HTML documents separate', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      '<style>article { color: red; }</style><article>Public</article>',
    )

    workspace = addPlaygroundFile(
      workspace,
      null,
      'admin.html',
      '<style>article { color: green; }</style><article>Admin</article>',
    )

    const project = await analyze(workspace)

    const targets = collectPlaygroundContextualTargets(project, {
      applicationEntryUri: 'playground:///index.html',
    })

    expect(targets.length).toBeGreaterThan(0)

    expect(
      targets.every(({ target }) => target.context.ownerUri === 'playground:///index.html'),
    ).toBe(true)
  })
})

it('switches application entries on the same analyzer without changing earlier snapshots', async () => {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    '<style>article { color: red; }</style><article>Public</article>',
  )

  workspace = addPlaygroundFile(
    workspace,
    null,
    'admin.html',
    '<style>article { color: green; }</style><article>Admin</article>',
  )

  const analyzer = createPlaygroundAnalyzer()

  const first = await analyzer.analyze(setPlaygroundApplicationEntry(workspace, 1))
  const second = await analyzer.analyze(setPlaygroundApplicationEntry(workspace, 2))
  const unselected = await analyzer.analyze(workspace)

  if (first.kind !== 'updated' || second.kind !== 'updated' || unselected.kind !== 'updated') {
    throw new Error('Expected completed analysis snapshots')
  }

  expect(first.result.applicationEntryUri).toBe('playground:///index.html')
  expect(second.result.applicationEntryUri).toBe('playground:///admin.html')
  expect(unselected.result.applicationEntryUri).toBeUndefined()

  const firstTargets = presentPlaygroundCascade(first.result)
  const secondTargets = presentPlaygroundCascade(second.result)

  expect(firstTargets.length).toBeGreaterThan(0)
  expect(secondTargets.length).toBeGreaterThan(0)

  function authoredSources(targets: ReturnType<typeof presentPlaygroundCascade>) {
    return targets.flatMap(({ source }) => (source ? [source.documentUri] : []))
  }

  expect(authoredSources(firstTargets)).toContain('playground:///index.html')
  expect(authoredSources(firstTargets)).not.toContain('playground:///admin.html')
  expect(authoredSources(secondTargets)).toContain('playground:///admin.html')
  expect(authoredSources(secondTargets)).not.toContain('playground:///index.html')

  expect(authoredSources(presentPlaygroundCascade(unselected.result))).toEqual(
    expect.arrayContaining(['playground:///index.html', 'playground:///admin.html']),
  )
})
