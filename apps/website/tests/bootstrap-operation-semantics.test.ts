import { createReactScriptInterpreter } from '@deansu/adapter-react'
import { createVueScriptInterpreter } from '@deansu/adapter-vue'
import { describe, expect, it } from 'vitest'
import { createScriptAdapter } from '@deansu/script-analysis'
import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createSvelteScriptInterpreter } from '@deansu/adapter-svelte'

const adapter = createScriptAdapter([
  createAngularScriptInterpreter(),
  createSvelteScriptInterpreter(),
])

async function analyze(content: string) {
  return adapter.analyze({
    uri: 'file:///workspace/arbitrary.ts',
    languageId: 'typescript',
    content,
  })
}

describe('Angular bootstrap operation identities', () => {
  const platformImport =
    "import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';"

  const applicationImport = "import { bootstrapApplication } from '@angular/platform-browser';"

  it.each([
    [
      'different modules on one platform',
      'const platform = platformBrowserDynamic(); platform.bootstrapModule(First); platform.bootstrapModule(Second);',
    ],
    [
      'separate authored operations for the same module',
      'const platform = platformBrowserDynamic(); platform.bootstrapModule(App); platform.bootstrapModule(App);',
    ],
  ])('retains independent entries for %s', async (_name, source) => {
    const result = await analyze(platformImport + source)
    const entries = result.applicationEntries ?? []

    expect(entries).toHaveLength(2)
    expect(entries[0]?.location).not.toEqual(entries[1]?.location)
  })

  it.each([
    'bootstrapApplication(App).catch(reportError)',
    'bootstrapApplication(App).then(onReady)',
    'bootstrapApplication(App).then(onReady).catch(reportError)',
    'await bootstrapApplication(App)',
    'const application = await bootstrapApplication(App)',
  ])('recognizes standalone bootstrap: %s', async (source) => {
    const result = await analyze(applicationImport + source)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    'platformBrowserDynamic().bootstrapModule(App).catch(reportError)',
    'platformBrowserDynamic().bootstrapModule(App).then(onReady)',
    'await platformBrowserDynamic().bootstrapModule(App)',
    'const platform = platformBrowserDynamic(); platform.bootstrapModule(App).catch(reportError)',
  ])('recognizes module bootstrap: %s', async (source) => {
    const result = await analyze(platformImport + source)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    'bootstrapApplication().catch(reportError)',
    'bootstrapApplication(App).unknownOperation()',
    'consume(bootstrapApplication(App))',
    'function start() { bootstrapApplication(App).catch(reportError) }',
  ])('does not infer unsupported operations: %s', async (source) => {
    const result = await analyze(applicationImport + source)

    expect(result.applicationEntries ?? []).toEqual([])
  })
})

describe('Svelte mounting target evidence', () => {
  const imports = "import { mount, hydrate } from 'svelte';"

  it.each([
    'mount(App, { target })',
    'mount(App, { target: container })',
    'hydrate(App, { target: container })',
    'mount(App, { target: document.body, props: {} })',
    'mount(App, { ["target"]: container })',
  ])('recognizes an authored target: %s', async (source) => {
    const result = await analyze(imports + source)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    'mount(App, {})',
    'mount(App, { props: {} })',
    'hydrate(App, { props: {} })',
    'mount(App, null)',
    'mount(App, false)',
    'mount(App, { target: null })',
  ])('rejects a demonstrably missing target: %s', async (source) => {
    const result = await analyze(imports + source)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })
})

describe('Cross-framework operation boundaries', () => {
  const composed = createScriptAdapter([
    createReactScriptInterpreter(),
    createVueScriptInterpreter(),
    createAngularScriptInterpreter(),
    createSvelteScriptInterpreter(),
  ])

  async function analyzeAll(content: string) {
    return composed.analyze({
      uri: 'file:///workspace/ordinary-module.ts',
      languageId: 'typescript',
      content,
    })
  }

  it('retains independent entries from all four interpreters', async () => {
    const content = `
      import { createRoot } from 'react-dom/client'
      import { createApp } from 'vue'
      import { bootstrapApplication } from '@angular/platform-browser'
      import { mount } from 'svelte'

      createRoot(container).render(ReactApp)
      createApp(VueApp).mount('#vue')
      bootstrapApplication(AngularApp).catch(reportError)
      mount(SvelteApp, { target: container })
    `

    const result = await analyzeAll(content)
    const entries = result.applicationEntries ?? []

    expect(entries).toHaveLength(4)
    expect(result.diagnostics).toEqual([])

    expect(entries.map((entry) => entry.frameworkId).sort()).toEqual([
      'angular',
      'react',
      'svelte',
      'vue',
    ])

    const operations = entries.map(({ location }) =>
      content.slice(location.range.start.offset, location.range.end.offset),
    )

    expect(operations).toEqual(
      expect.arrayContaining([
        'createRoot(container).render(ReactApp)',
        "createApp(VueApp).mount('#vue')",
        'bootstrapApplication(AngularApp)',
        'mount(SvelteApp, { target: container })',
      ]),
    )
  })

  it('preserves independent Angular completion locations', async () => {
    const content = `
      import { platformBrowser } from '@angular/platform-browser'
      const platform = platformBrowser()
      platform.bootstrapModule(First).catch(reportError)
      await platform.bootstrapModule(Second)
    `

    const result = await analyzeAll(content)
    const entries = result.applicationEntries ?? []

    expect(result.diagnostics).toEqual([])
    expect(entries).toHaveLength(2)

    expect(
      entries.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['platform.bootstrapModule(First)', 'platform.bootstrapModule(Second)'])
  })

  it('retains factory-based identity for React and Vue', async () => {
    const result = await analyzeAll(`
      import { createRoot } from 'react-dom/client'
      import { createApp } from 'vue'
      const root = createRoot(container)
      root.render(First)
      root.render(Second)
      const app = createApp(App)
      app.mount('#first')
      app.mount('#second')
    `)

    expect(result.applicationEntries).toHaveLength(2)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    "import { createRoot } from 'react-dom/client'; createRoot(container).render(App).catch(reportError)",
    "import { createApp } from 'vue'; createApp(App).mount('#app').then(onReady)",
    "import { mount } from 'svelte'; mount(App, { target }).finally(cleanup)",
    "import { bootstrapApplication } from '@angular/platform-browser'; bootstrapApplication(App)['catch'](reportError)",
    "import { bootstrapApplication } from '@angular/platform-browser'; bootstrapApplication(App).catch(...handlers)",
  ])('does not generalize promise handling: %s', async (content) => {
    const result = await analyzeAll(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it('recognizes supported Angular finally wrappers', async () => {
    const result = await analyzeAll(`
      import { bootstrapApplication } from '@angular/platform-browser'
      await bootstrapApplication(App).finally(cleanup)
    `)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    'mount(App, options)',
    'mount(App, { ...options })',
    'mount(App, { ...options, target })',
    'mount(App, { target: null, ...options })',
    'mount(App, { target: null, [key]: value })',
    'mount(App, { target: null, target: container })',
  ])('preserves potentially valid opaque options: %s', async (operation) => {
    const result = await analyzeAll("import { mount } from 'svelte';" + operation)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    'mount(App, { ...options, target: null })',
    'mount(App, { target: container, target: null })',
    'mount(App, { [key]: value, target: false })',
    'mount(App, [])',
    'mount(App, "container")',
  ])('rejects statically invalid final targets: %s', async (operation) => {
    const result = await analyzeAll("import { mount } from 'svelte';" + operation)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })

  it('recomputes mounting evidence after document revisions', async () => {
    const imports = "import { mount } from 'svelte';"

    const initial = await analyzeAll(imports + 'mount(App, { target })')
    const invalid = await analyzeAll(imports + 'mount(App, {})')
    const recovered = await analyzeAll(imports + 'mount(App, { target })')

    expect(initial.applicationEntries).toHaveLength(1)
    expect(invalid.applicationEntries ?? []).toEqual([])
    expect(recovered.applicationEntries).toEqual(initial.applicationEntries)
    expect(recovered.diagnostics).toEqual([])
  })
})
