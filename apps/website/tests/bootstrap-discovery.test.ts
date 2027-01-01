import { describe, expect, it } from 'vitest'
import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createSvelteScriptInterpreter } from '@deansu/adapter-svelte'
import { createReactScriptInterpreter } from '@deansu/adapter-react'
import { createVueScriptInterpreter } from '@deansu/adapter-vue'
import { createScriptAdapter } from '@deansu/script-analysis'
import type { SourceDocument } from '@deansu/contracts'

const adapter = createScriptAdapter([createReactScriptInterpreter(), createVueScriptInterpreter()])

async function analyze(content: string, languageId: SourceDocument['languageId'] = 'typescript') {
  return adapter.analyze({
    uri: 'file:///arbitrary-authored-source',
    languageId,
    content,
  })
}

describe('Authored React and Vue bootstrap discovery', () => {
  it.each([
    ['react', "import { createRoot } from 'react-dom/client'; createRoot(container).render(App)"],
    [
      'react',
      "import { createRoot as root } from 'react-dom/client'; const r = root(container); r.render(App)",
    ],
    ['react', "import * as DOM from 'react-dom/client'; DOM.hydrateRoot(container, App)"],
    ['vue', "import { createApp } from 'vue'; createApp(App).mount('#app')"],
    [
      'vue',
      "import { createApp as create } from 'vue'; const app = create(App); app.mount('#app')",
    ],
    ['vue', "import * as Vue from 'vue'; Vue.createSSRApp(App).mount('#app')"],
  ])('discovers %s bootstrap from import evidence', async (frameworkId, content) => {
    const result = await analyze(content)

    expect(result.status).toBe('complete')
    expect(result.applicationEntries).toHaveLength(1)
    expect(result.applicationEntries?.[0]).toMatchObject({
      kind: 'bootstrap',
      frameworkId,
      evidence: { kind: 'source' },
    })
  })

  it.each([
    'createRoot(container).render(App)',
    "import { createRoot } from './unrelated'; createRoot(container).render(App)",
    "import type { createApp } from 'vue'; createApp(App).mount('#app')",
    "import { createRoot } from 'react-dom/client'; createRoot(container)",
    "import { createApp } from 'vue'; createApp(App)",
    "import { createApp } from 'vue'; function f(createApp: any) { createApp(App).mount('#app') }",
    "import { createApp } from 'vue'; let app = createApp(App); app.mount('#app')",
    "import * as Vue from 'vue'; Vue.createApp = other; Vue.createApp(App).mount('#app')",
    "import { createRoot } from 'react-dom/client'; const root = createRoot(container); root.render = other; root.render(App)",
    "import { createApp } from 'vue'; createApp().mount('#app')",
    "import { createRoot } from 'react-dom/client'; createRoot(container).render()",
  ])('does not confirm unsupported evidence: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it.each(['javascript', 'typescript', 'javascriptreact', 'typescriptreact'] as const)(
    'supports ordinary authored %s entries',
    async (languageId) => {
      const result = await analyze(
        "import { createApp } from 'vue'; createApp(App).mount('#app')",
        languageId,
      )

      expect(result.applicationEntries).toHaveLength(1)
    },
  )

  it('retains independent operations and original source locations', async () => {
    const content = [
      "import { createRoot } from 'react-dom/client'",
      "import { createApp } from 'vue'",
      'createRoot(first).render(App)',
      'createRoot(second).render(App)',
      "createApp(App).mount('#third')",
    ].join('\n')

    const result = await analyze(content)
    const entries = result.applicationEntries ?? []

    expect(entries.map((entry) => entry.frameworkId)).toEqual(['react', 'react', 'vue'])

    expect(
      entries.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual([
      'createRoot(first).render(App)',
      'createRoot(second).render(App)',
      "createApp(App).mount('#third')",
    ])
  })

  it.each([
    "import { createApp } from 'vue'; const { createApp } = other; createApp(App).mount('#app')",
    "import { createApp } from 'vue'; function createApp() {}; createApp(App).mount('#app')",
    "import { createApp } from 'vue'; import { createApp } from './other'; createApp(App).mount('#app')",
    "import * as Vue from 'vue'; const Vue = other; Vue.createApp(App).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app = other; app.mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); configure(app); app.mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app.unknown(); app.mount('#app')",
    "import { createRoot } from 'react-dom/client'; const root = createRoot(container); root['render'] = other; root.render(App)",
  ])('rejects conflicting or escaped bindings: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it.each([
    "import { createApp } from 'vue'; const app = createApp(App); app.use(router); app.mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app.use(router); app.use(pinia); app.mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app.component('Card', Card); app.directive('focus', focus); app.mount('#app')",
    "import { createSSRApp } from 'vue'; const app = createSSRApp(App); app.provide(key, value); app.mount('#app')",
    "import { createApp } from 'vue'; createApp(App).use(router).use(pinia).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App).use(router); app.mount('#app')",
    "import * as Vue from 'vue'; Vue.createApp(App).use(router).mount('#app')",
  ])('recognizes configured Vue applications: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.applicationEntries?.[0]?.frameworkId).toBe('vue')
  })

  it.each([
    "import { createRoot } from 'react-dom/client'; const root = createRoot(container); root.use(router); root.render(App)",
    "import { createApp } from 'vue'; createApp(App).unknown().mount('#app')",
    "import { createApp } from 'vue'; createApp(App).use(router)",
    "import { createApp } from 'vue'; const app = createApp(App); app.createApp(App); app.mount('#app')",
  ])('rejects unsupported configuration: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it.each([
    "import { createApp } from 'vue'; const app = createApp(App); app.use(router).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app.use(router).use(pinia).mount('#app')",
    "import { createSSRApp } from 'vue'; const app = createSSRApp(App); app.provide(key, value).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App).use(router); app.directive('focus', focus).mount('#app')",
  ])('recognizes configuration chains on existing handles: %s', async (content) => {
    const result = await analyze(content)

    expect(result.status).toBe('complete')
    expect(result.applicationEntries).toHaveLength(1)
    expect(result.applicationEntries?.[0]?.frameworkId).toBe('vue')
  })

  it.each([
    "import { createApp } from 'vue'; const app = createApp(App); app.component('Card').mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app.directive('focus').mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); configure(app); app.use(router).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); const alias = app.use(router); alias.mount('#app')",
    "import { createApp } from 'vue'; let app = createApp(App); app.use(router).mount('#app')",
  ])('rejects unsupported existing-handle chains: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics.some(({ code }) => code === 'bootstrap-unresolved')).toBe(true)
  })

  it('retains configuration chain source evidence for an existing handle', async () => {
    const content = [
      "import { createApp } from 'vue'",
      'const app = createApp(App)',
      "app.use(router).use(pinia).mount('#app')",
    ].join('\n')

    const result = await analyze(content)
    const evidence = result.applicationEntries?.[0]?.evidence

    expect(evidence?.kind).toBe('source')

    if (evidence?.kind !== 'source') {
      throw new Error('Expected authored bootstrap evidence')
    }

    expect(
      evidence.locations.map(({ range }) => content.slice(range.start.offset, range.end.offset)),
    ).toEqual([
      'createApp',
      'createApp(App)',
      'app.use(router)',
      'app.use(router).use(pinia)',
      "app.use(router).use(pinia).mount('#app')",
    ])
  })

  it.each(['javascript', 'typescript', 'javascriptreact', 'typescriptreact'] as const)(
    'reports available empty React discovery for %s',
    async (languageId) => {
      const reactOnly = createScriptAdapter([createReactScriptInterpreter()])
      const result = await reactOnly.analyze({
        uri: 'file:///ordinary-source',
        languageId,
        content: 'export const value = 1',
      })

      expect(result.status).toBe('complete')
      expect(result.applicationEntries).toEqual([])
    },
  )

  it('retains one application entry for repeated rendering of the same root', async () => {
    const result = await analyze(
      "import { createRoot } from 'react-dom/client'; const root = createRoot(container); root.render(First); root.render(Second)",
    )

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.applicationEntries?.[0]?.frameworkId).toBe('react')
  })

  it('retains independent roots with repeated rendering', async () => {
    const result = await analyze(
      "import { createRoot } from 'react-dom/client'; const first = createRoot(a); const second = createRoot(b); first.render(App); second.render(App); first.render(Other)",
    )

    expect(result.applicationEntries).toHaveLength(2)
  })

  it.each([
    "import { createApp } from 'vue'; if (condition) { var createApp = other }; createApp(App).mount('#app')",
    "import { createApp } from 'vue'; enum createApp { Other }; createApp(App).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); const app = other; app.mount('#app')",
  ])('rejects conflicting module declarations: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it.each([
    [
      'vue',
      "import * as Vue from 'vue'; const state = Vue.reactive({}); Vue.createApp(App).mount('#app')",
    ],
    [
      'vue',
      "import * as Vue from 'vue'; const App = Vue.defineComponent({}); Vue.createApp(App).mount('#app')",
    ],
  ])('allows unrelated namespace API calls for %s', async (frameworkId, content) => {
    const result = await analyze(content)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.applicationEntries?.[0]?.frameworkId).toBe(frameworkId)
  })

  it.each([
    "import { createApp } from 'vue'; createApp.unknown(); createApp(App).mount('#app')",
    "import * as Vue from 'vue'; Vue(); Vue.createApp(App).mount('#app')",
    "import { createApp } from 'vue'; const app = createApp(App); app(); app.mount('#app')",
    "import { createRoot } from 'react-dom/client'; const root = createRoot(container); root(); root.render(App)",
    "import * as Vue from 'vue'; configure(Vue); Vue.createApp(App).mount('#app')",
  ])('rejects unsupported binding uses: %s', async (content) => {
    const result = await analyze(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it.each([
    ['react', "import { createRoot } from 'react-dom/client'; createRoot(container)"],
    ['vue', "import { createApp } from 'vue'; createApp(App)"],
    ['vue', "import { createApp } from 'vue'; createApp(App).component('Card').mount('#app')"],
    ['vue', "import { createApp } from 'vue'; createApp(App).directive('focus').mount('#app')"],
    ['vue', "import { createApp } from 'vue'; createApp(App).provide('key').mount('#app')"],
    [
      'vue',
      "import { createApp } from 'vue'; const app = createApp(App); configure(app); app.mount('#app')",
    ],
  ])('reports unresolved authored bootstrap evidence for %s', async (frameworkId, content) => {
    const result = await analyze(content)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')

    const diagnostics = result.diagnostics.filter(({ code }) => code === 'bootstrap-unresolved')

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({
      source: frameworkId,
      severity: 'info',
    })
    expect(diagnostics[0]?.location).toBeDefined()
    expect(diagnostics[0]?.relatedLocations).toHaveLength(1)
  })

  it('does not report unresolved bootstrap for unrelated factories', async () => {
    const result = await analyze(
      "import { createApp } from './other'; createApp(App).mount('#app')",
    )

    expect(result.diagnostics.some(({ code }) => code === 'bootstrap-unresolved')).toBe(false)
  })

  it('retains confirmed entries alongside unresolved operations', async () => {
    const result = await analyze(
      "import { createApp } from 'vue'; createApp(App).mount('#app'); createApp(Other)",
    )

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.diagnostics.filter(({ code }) => code === 'bootstrap-unresolved')).toHaveLength(1)
    expect(result.status).toBe('partial')
  })

  it('does not confirm ambiguous import bindings', async () => {
    const result = await analyze(
      "import { createApp } from 'vue'; const createApp = other; createApp(App).mount('#app')",
    )

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it('does not confirm bootstrap evidence from invalid syntax', async () => {
    const result = await analyze(
      "import { createApp } from 'vue'; createApp(App).mount('#app'); const broken =",
    )

    expect(result.status).not.toBe('complete')
    expect(result.applicationEntries ?? []).toEqual([])
  })
})

describe('Authored Angular and Svelte bootstrap discovery', () => {
  const composed = createScriptAdapter([
    createAngularScriptInterpreter(),
    createSvelteScriptInterpreter(),
  ])

  async function analyzeBootstrap(
    content: string,
    languageId: SourceDocument['languageId'] = 'typescript',
  ) {
    return composed.analyze({
      uri: 'file:///arbitrary-bootstrap-source',
      languageId,
      content,
    })
  }

  it.each([
    [
      'angular',
      "import { bootstrapApplication } from '@angular/platform-browser'; bootstrapApplication(App)",
    ],
    [
      'angular',
      "import { bootstrapApplication as start } from '@angular/platform-browser'; start(App, config)",
    ],
    [
      'angular',
      "import * as Browser from '@angular/platform-browser'; Browser.bootstrapApplication(App)",
    ],
    [
      'angular',
      "import { platformBrowserDynamic } from '@angular/platform-browser-dynamic'; platformBrowserDynamic().bootstrapModule(AppModule)",
    ],
    [
      'angular',
      "import { platformBrowser } from '@angular/platform-browser'; platformBrowser().bootstrapModule(AppModule)",
    ],
    [
      'angular',
      "import { platformBrowserDynamic as platform } from '@angular/platform-browser-dynamic'; const p = platform(); p.bootstrapModule(AppModule)",
    ],
    ['svelte', "import { mount } from 'svelte'; mount(App, { target })"],
    ['svelte', "import { hydrate as start } from 'svelte'; start(App, { target })"],
    ['svelte', "import * as Svelte from 'svelte'; Svelte.mount(App, { target })"],
    ['svelte', "import { mount } from 'svelte'; const app = mount(App, { target })"],
  ])('recognizes authored %s bootstrap: %s', async (frameworkId, content) => {
    const result = await analyzeBootstrap(content)

    expect(result.status).toBe('complete')
    expect(result.applicationEntries).toHaveLength(1)
    expect(result.applicationEntries?.[0]).toMatchObject({
      kind: 'bootstrap',
      frameworkId,
      evidence: { kind: 'source' },
    })
  })

  it.each([
    'bootstrapApplication(App)',
    "import { bootstrapApplication } from './other'; bootstrapApplication(App)",
    "import type { bootstrapApplication } from '@angular/platform-browser'; bootstrapApplication(App)",
    "import { bootstrapApplication } from '@angular/platform-browser'; bootstrapApplication()",
    "import { platformBrowserDynamic } from '@angular/platform-browser-dynamic'; platformBrowserDynamic()",
    "import { platformBrowserDynamic } from '@angular/platform-browser-dynamic'; platformBrowserDynamic().bootstrapModule()",
    "import { platformBrowser } from '@angular/platform-browser'; let p = platformBrowser(); p.bootstrapModule(AppModule)",
    "import { platformBrowser } from '@angular/platform-browser'; const p = platformBrowser(); configure(p); p.bootstrapModule(AppModule)",
    "import { bootstrapApplication } from '@angular/platform-browser'; function f(bootstrapApplication: any) { bootstrapApplication(App) }",
    'mount(App, { target })',
    "import { mount } from './other'; mount(App, { target })",
    "import type { mount } from 'svelte'; mount(App, { target })",
    "import { mount } from 'svelte'; mount(App)",
    "import { hydrate } from 'svelte'; hydrate()",
    "import * as Svelte from 'svelte'; Svelte.mount = other; Svelte.mount(App, { target })",
    "import { mount } from 'svelte'; function f(mount: any) { mount(App, { target }) }",
    "import App from './App.svelte'; new App({ target })",
  ])('does not confirm unsupported bootstrap: %s', async (content) => {
    const result = await analyzeBootstrap(content)

    expect(result.applicationEntries ?? []).toEqual([])
  })

  it.each(['javascript', 'typescript', 'javascriptreact', 'typescriptreact'] as const)(
    'discovers Angular and Svelte bootstrap in %s',
    async (languageId) => {
      const result = await analyzeBootstrap(
        "import { bootstrapApplication } from '@angular/platform-browser'; import { mount } from 'svelte'; bootstrapApplication(App); mount(Other, { target })",
        languageId,
      )

      expect(result.status).toBe('complete')
      expect(result.applicationEntries?.map(({ frameworkId }) => frameworkId)).toEqual([
        'angular',
        'svelte',
      ])
    },
  )

  it.each([
    [
      'angular',
      "import { bootstrapApplication } from '@angular/platform-browser'; bootstrapApplication()",
    ],
    ['angular', "import { platformBrowser } from '@angular/platform-browser'; platformBrowser()"],
    ['svelte', "import { mount } from 'svelte'; mount(App)"],
    ['svelte', "import { hydrate } from 'svelte'; hydrate(App)"],
  ])('reports unresolved %s bootstrap evidence', async (frameworkId, content) => {
    const result = await analyzeBootstrap(content)

    expect(result.status).toBe('partial')
    expect(result.applicationEntries).toEqual([])

    const diagnostics = result.diagnostics.filter(({ code }) => code === 'bootstrap-unresolved')

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({
      source: frameworkId,
      severity: 'info',
    })
    expect(diagnostics[0]?.location).toBeDefined()
    expect(diagnostics[0]?.relatedLocations).toHaveLength(1)
  })

  it('retains independent operations and their original locations', async () => {
    const content = [
      "import { bootstrapApplication } from '@angular/platform-browser'",
      "import { mount } from 'svelte'",
      'bootstrapApplication(First)',
      'bootstrapApplication(Second)',
      'mount(Third, { target: first })',
      'mount(Fourth, { target: second })',
    ].join('\n')

    const result = await analyzeBootstrap(content)

    expect(result.applicationEntries?.map(({ frameworkId }) => frameworkId)).toEqual([
      'angular',
      'angular',
      'svelte',
      'svelte',
    ])

    expect(
      result.applicationEntries?.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual([
      'bootstrapApplication(First)',
      'bootstrapApplication(Second)',
      'mount(Third, { target: first })',
      'mount(Fourth, { target: second })',
    ])
  })
})
