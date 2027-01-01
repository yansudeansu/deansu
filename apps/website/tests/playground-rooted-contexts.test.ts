import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { usePlaygroundSession } from '../src/playground/session.js'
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

it('analyzes an explicitly selected authored entry independently of editor navigation', async () => {
  const session = usePlaygroundSession()
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'Storefront.vue',
    `<template><main class="storefront">Storefront</main></template>
<style>.storefront { color: red; }</style>`,
  )

  workspace = addPlaygroundFile(
    workspace,
    null,
    'Backoffice.vue',
    `<template><aside class="backoffice">Backoffice</aside></template>
<style>.backoffice { color: green; }</style>`,
  )

  session.replaceWorkspace(workspace)

  try {
    const unselected = await analyze(session.workspace.value)

    expect(unselected.applicationEntryUri).toBeUndefined()
    expect(unselected.moduleStylesheetProfile).toBeUndefined()

    session.setApplicationEntry(1, 'retained-static-imports')

    const selected = session.workspace.value

    session.selectTab(2)

    expect(session.active.value).toBe(2)
    expect(session.workspace.value).toBe(selected)

    const rooted = await analyze(session.workspace.value)

    expect(rooted.applicationEntryUri).toBe('playground:///Storefront.vue')
    expect(rooted.moduleStylesheetProfile).toBe('retained-static-imports')

    const targets = collectPlaygroundContextualTargets(rooted)

    expect(targets.length).toBeGreaterThan(0)
    expect(targets.some(({ target }) => target.element.tagName === 'main')).toBe(true)
    expect(targets.some(({ target }) => target.element.tagName === 'aside')).toBe(false)

    session.setApplicationEntry(1, null)

    const unprofiled = await analyze(session.workspace.value)

    expect(unprofiled.applicationEntryUri).toBe('playground:///Storefront.vue')
    expect(unprofiled.moduleStylesheetProfile).toBeUndefined()
    expect(rooted.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(session.active.value).toBe(2)
  } finally {
    session.replaceWorkspace(createPlaygroundWorkspace())
  }
})

describe('Authored application entry discovery', () => {
  const document = `<!doctype html>
<html lang="en">
  <head>
    <title>Storefront</title>
    <link rel="stylesheet" href="./palette.css">
  </head>
  <body>
    <main class="product">Product</main>
  </body>
</html>`

  it('establishes an authored document context independently of editor navigation', async () => {
    const session = usePlaygroundSession()
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(workspace, null, 'Storefront.html', document)
    workspace = addPlaygroundFile(workspace, null, 'palette.css', '.product { color: red; }')

    session.replaceWorkspace(workspace)

    try {
      const analyzer = createPlaygroundAnalyzer()
      const initial = await analyzer.analyze(session.workspace.value)

      expect(initial.kind).toBe('updated')

      if (initial.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      const entry = initial.result.sourceDocuments.find(({ uri }) =>
        uri.endsWith('/Storefront.html'),
      )

      expect(entry).toBeDefined()
      expect(initial.result.applicationEntryUris).toEqual(['playground:///Storefront.html'])
      expect(Object.isFrozen(initial.result.applicationEntryUris)).toBe(true)
      expect(initial.result.applicationEntryUri).toBe(entry?.uri)
      expect(initial.result.moduleStylesheetProfile).toBeUndefined()

      session.selectTab(2)

      expect(session.active.value).toBe(2)
      expect(session.workspace.value).toBe(workspace)

      const navigated = await analyzer.analyze(session.workspace.value)

      if (navigated.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      expect(navigated.result.applicationEntryUri).toBe(entry?.uri)
      expect(navigated.result.moduleStylesheetProfile).toBeUndefined()
    } finally {
      session.replaceWorkspace(createPlaygroundWorkspace())
    }
  })

  it('does not arbitrarily select between independent authored documents', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(workspace, null, 'Storefront.html', document)
    workspace = addPlaygroundFile(workspace, null, 'Backoffice.html', document)

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    expect(update.result.applicationEntryUri).toBeUndefined()
    expect(update.result.moduleStylesheetProfile).toBeUndefined()
    expect(update.result.applicationEntryUris).toEqual([
      'playground:///Backoffice.html',
      'playground:///Storefront.html',
    ])

    const selected = await analyze(setPlaygroundApplicationEntry(workspace, 2))

    expect(selected.applicationEntryUri).toBe('playground:///Backoffice.html')
    expect(selected.applicationEntryUris).toEqual(update.result.applicationEntryUris)
    expect(selected.moduleStylesheetProfile).toBeUndefined()
  })

  it('does not establish an application entry from an HTML fragment alone', async () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'Product.html',
      '<article class="product">Product</article>',
    )

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    expect(update.result.applicationEntryUri).toBeUndefined()
    expect(update.result.moduleStylesheetProfile).toBeUndefined()
  })

  it('excludes component-owned HTML from standalone application discovery', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(workspace, null, 'Storefront.html', document)

    workspace = addPlaygroundFile(
      workspace,
      null,
      'Product.html',
      '<html><body><article>Product</article></body></html>',
    )

    workspace = addPlaygroundFile(
      workspace,
      null,
      'Product.ts',
      `import { Component } from '@angular/core'

@Component({
  selector: 'app-product',
  standalone: true,
  templateUrl: './Product.html',
})
export class ProductComponent {}`,
    )

    const result = await analyze(workspace)

    expect(result.externalTemplates).toHaveLength(1)

    expect(
      result.documents.some(({ document }) => document.uri === 'playground:///Product.html'),
    ).toBe(true)

    expect(
      result.effectiveDocuments.some(
        ({ document }) => document.uri === 'playground:///Product.html',
      ),
    ).toBe(false)

    expect(result.applicationEntryUris).toEqual(['playground:///Storefront.html'])
    expect(result.applicationEntryUri).toBe('playground:///Storefront.html')
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('recovers application discovery without mutating earlier snapshots', async () => {
    const analyzer = createPlaygroundAnalyzer()

    const fragment = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'Storefront.html',
      '<main>Product</main>',
    )

    const authored = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'Storefront.html',
      document,
    )

    const ambiguous = addPlaygroundFile(authored, null, 'Backoffice.html', document)

    const initial = await analyzer.analyze(fragment)
    const discovered = await analyzer.analyze(authored)
    const multiple = await analyzer.analyze(ambiguous)
    const recovered = await analyzer.analyze(authored)

    if (
      initial.kind !== 'updated' ||
      discovered.kind !== 'updated' ||
      multiple.kind !== 'updated' ||
      recovered.kind !== 'updated'
    ) {
      throw new Error('Expected completed project analyses')
    }

    expect(initial.result.applicationEntryUris).toEqual([])
    expect(initial.result.applicationEntryUri).toBeUndefined()

    expect(discovered.result.applicationEntryUris).toEqual(['playground:///Storefront.html'])
    expect(discovered.result.applicationEntryUri).toBe('playground:///Storefront.html')

    expect(multiple.result.applicationEntryUris).toEqual([
      'playground:///Backoffice.html',
      'playground:///Storefront.html',
    ])
    expect(multiple.result.applicationEntryUri).toBeUndefined()

    expect(recovered.result.applicationEntryUris).toEqual(discovered.result.applicationEntryUris)
    expect(recovered.result.applicationEntryUri).toBe(discovered.result.applicationEntryUri)
    expect(recovered.result.moduleStylesheetProfile).toBeUndefined()
  })
})

describe('Authored script application entry discovery', () => {
  const reactBootstrap = `
import { createRoot } from 'react-dom/client'
import App from './Product'
import './palette.css'

createRoot(container).render(App)
`

  const vueBootstrap = `
import { createApp } from 'vue'
import App from './Product.vue'
import './palette.css'

createApp(App).use(router).mount('#app')
`

  it.each([
    ['Launch.js', reactBootstrap],
    ['Launch.ts', reactBootstrap],
    ['Launch.jsx', reactBootstrap],
    ['Launch.tsx', reactBootstrap],
    ['Launch.js', vueBootstrap],
    ['Launch.ts', vueBootstrap],
    ['Launch.jsx', vueBootstrap],
    ['Launch.tsx', vueBootstrap],
  ])('discovers an authored bootstrap in %s without example metadata', async (name, content) => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, name, content)

    const result = await analyze(workspace)
    const uri = `playground:///${name}`

    expect(result.applicationEntryUris).toEqual([uri])
    expect(result.applicationEntryUri).toBe(uri)
    expect(result.moduleStylesheetProfile).toBeUndefined()
    expect(Object.isFrozen(result.applicationEntryUris)).toBe(true)
  })

  it('distinguishes authored bootstrap from unrelated graph roots', async () => {
    let workspace = createPlaygroundWorkspace()

    const files = [
      ['Launch.ts', reactBootstrap],
      ['Product.tsx', 'export default function Product() { return <article>Product</article> }'],
      ['palette.css', 'article { color: red; }'],
      ['Unrelated.ts', 'export const unrelated = true'],
      ['main.ts', "import { createApp } from 'vue'; export const app = createApp(Product)"],
      ['index.ts', "import { createRoot } from './Unrelated'; createRoot(container).render(App)"],
    ] as const

    for (const [name, content] of files) {
      workspace = addPlaygroundFile(workspace, null, name, content)
    }

    const result = await analyze(workspace)

    expect(result.applicationEntryUris).toEqual(['playground:///Launch.ts'])
    expect(result.applicationEntryUri).toBe('playground:///Launch.ts')
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('does not arbitrarily select between React and Vue applications', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(workspace, null, 'Storefront.ts', reactBootstrap)
    workspace = addPlaygroundFile(workspace, null, 'Backoffice.ts', vueBootstrap)

    const result = await analyze(workspace)

    expect(result.applicationEntryUris).toEqual([
      'playground:///Backoffice.ts',
      'playground:///Storefront.ts',
    ])
    expect(result.applicationEntryUri).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()

    const selected = await analyze(setPlaygroundApplicationEntry(workspace, 2))

    expect(selected.applicationEntryUri).toBe('playground:///Backoffice.ts')
    expect(selected.applicationEntryUris).toEqual(result.applicationEntryUris)
    expect(selected.moduleStylesheetProfile).toBeUndefined()
  })

  it.each([
    "import { createRoot } from 'react-dom/client'; createRoot(container)",
    "import { createApp } from 'vue'; createApp(App)",
    "import { createApp } from 'vue'; const createApp = other; createApp(App).mount('#app')",
    "import { createApp } from './other'; createApp(App).mount('#app')",
    "import type { createApp } from 'vue'; createApp(App).mount('#app')",
  ])('does not establish an application from unsupported evidence: %s', async (content) => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'main.ts', content)

    const result = await analyze(workspace)

    expect(result.applicationEntryUris).toEqual([])
    expect(result.applicationEntryUri).toBeUndefined()
    expect(result.moduleStylesheetProfile).toBeUndefined()
  })

  it('recovers bootstrap discovery without mutating earlier snapshots', async () => {
    const analyzer = createPlaygroundAnalyzer()

    const incomplete = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'Launch.ts',
      "import { createApp } from 'vue'; createApp(App)",
    )

    const complete = addPlaygroundFile(createPlaygroundWorkspace(), null, 'Launch.ts', vueBootstrap)

    const initial = await analyzer.analyze(incomplete)
    const discovered = await analyzer.analyze(complete)
    const removed = await analyzer.analyze(incomplete)
    const recovered = await analyzer.analyze(complete)

    if (
      initial.kind !== 'updated' ||
      discovered.kind !== 'updated' ||
      removed.kind !== 'updated' ||
      recovered.kind !== 'updated'
    ) {
      throw new Error('Expected completed project analyses')
    }

    expect(initial.result.applicationEntryUris).toEqual([])
    expect(discovered.result.applicationEntryUris).toEqual(['playground:///Launch.ts'])
    expect(removed.result.applicationEntryUris).toEqual([])
    expect(recovered.result.applicationEntryUris).toEqual(['playground:///Launch.ts'])
    expect(recovered.result.applicationEntryUri).toBe('playground:///Launch.ts')
    expect(recovered.result.moduleStylesheetProfile).toBeUndefined()
  })
})
