import { describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import DefaultLayout from '../src/layouts/DefaultLayout.vue'
import DocumentationLayout from '../src/layouts/DocumentationLayout.vue'
import HomePage from '../src/pages/HomePage.vue'
import DocumentationPage from '../src/pages/DocumentationPage.vue'
import PlaygroundPage from '../src/pages/PlaygroundPage.vue'
import ChangelogPage from '../src/pages/ChangelogPage.vue'
import NotFoundPage from '../src/pages/NotFoundPage.vue'
import { createWebsiteRouter } from '../src/router/index.js'

const documentationRoutes = [
  { path: '/docs', name: 'documentation' },
  { path: '/docs/installation', name: 'documentation-installation' },
  { path: '/docs/configuration', name: 'documentation-configuration' },
  { path: '/docs/cli', name: 'documentation-cli' },
  { path: '/docs/cli/commands', name: 'documentation-cli-commands' },
  { path: '/docs/cli/results', name: 'documentation-cli-results' },
  { path: '/docs/guides/class-usages', name: 'documentation-class-usages' },
  {
    path: '/docs/guides/custom-properties',
    name: 'documentation-custom-properties',
  },
  { path: '/docs/guides/style-conflicts', name: 'documentation-style-conflicts' },
  { path: '/docs/frameworks/angular', name: 'documentation-frameworks-angular' },
  {
    path: '/docs/frameworks/angular/elements',
    name: 'documentation-frameworks-angular-elements',
  },
  {
    path: '/docs/frameworks/angular/components',
    name: 'documentation-frameworks-angular-components',
  },
  {
    path: '/docs/frameworks/angular/styles',
    name: 'documentation-frameworks-angular-styles',
  },
  {
    path: '/docs/frameworks/angular/resources',
    name: 'documentation-frameworks-angular-resources',
  },
]

describe('createWebsiteRouter', () => {
  it.each([
    { path: '/', name: 'home', component: HomePage },
    { path: '/playground', name: 'playground', component: PlaygroundPage },
    { path: '/changelog', name: 'changelog', component: ChangelogPage },
  ])('loads $name within the default layout', async ({ path, name, component }) => {
    const router = createWebsiteRouter(createMemoryHistory())

    await router.push(path)

    const route = router.currentRoute.value

    expect(route.name).toBe(name)
    expect(route.matched.map((record) => record.components?.default)).toEqual([
      DefaultLayout,
      component,
    ])
  })

  it.each(documentationRoutes)(
    'loads $name within the documentation layout',
    async ({ path, name }) => {
      const router = createWebsiteRouter(createMemoryHistory())

      await router.push(path)

      const route = router.currentRoute.value

      expect(route.name).toBe(name)
      expect(route.matched.map((record) => record.components?.default)).toEqual([
        DefaultLayout,
        DocumentationLayout,
        DocumentationPage,
      ])
    },
  )

  it.each([
    { name: 'home', path: '/' },
    ...documentationRoutes,
    { name: 'playground', path: '/playground' },
    { name: 'changelog', path: '/changelog' },
  ])('resolves the named $name route', ({ name, path }) => {
    const router = createWebsiteRouter(createMemoryHistory())

    expect(router.resolve({ name }).href).toBe(path)
  })

  it.each(['/unknown', '/unknown/nested/path', '/docs/unknown'])(
    'loads an unknown path within the default layout: %s',
    async (path) => {
      const router = createWebsiteRouter(createMemoryHistory())

      await router.push(path)

      const route = router.currentRoute.value

      expect(route.name).toBe('not-found')
      expect(route.matched.map((record) => record.components?.default)).toEqual([
        DefaultLayout,
        NotFoundPage,
      ])
    },
  )

  it('maintains independent navigation state for each router', async () => {
    const first = createWebsiteRouter(createMemoryHistory())
    const second = createWebsiteRouter(createMemoryHistory())

    await first.push('/unknown')
    await second.push('/')

    expect(first.currentRoute.value.name).toBe('not-found')
    expect(second.currentRoute.value.name).toBe('home')
  })

  it('resets the scroll position when navigating to a different page', async () => {
    const router = createWebsiteRouter(createMemoryHistory())

    await router.push('/')
    const from = router.currentRoute.value

    await router.push('/playground')
    const to = router.currentRoute.value

    expect(await router.options.scrollBehavior?.(to, from, null)).toEqual({
      top: 0,
      left: 0,
    })
  })

  it('preserves the scroll position when navigating within the same page path', async () => {
    const router = createWebsiteRouter(createMemoryHistory())

    await router.push('/docs')
    const from = router.currentRoute.value

    await router.push('/docs?example=1')
    const to = router.currentRoute.value

    expect(await router.options.scrollBehavior?.(to, from, null)).toBe(false)
  })

  it('restores a saved scroll position when one is available', async () => {
    const router = createWebsiteRouter(createMemoryHistory())

    await router.push('/docs')
    const from = router.currentRoute.value

    await router.push('/docs?example=1')
    const to = router.currentRoute.value

    const savedPosition = {
      top: 320,
      left: 12,
    }

    expect(await router.options.scrollBehavior?.(to, from, savedPosition)).toEqual(savedPosition)
  })

  it('focuses a documentation section when navigating to its anchor', async () => {
    const router = createWebsiteRouter(createMemoryHistory())
    const container = document.createElement('article')
    const heading = document.createElement('h2')

    container.className = 'documentation'
    heading.id = 'getting-started'
    heading.className = 'ui-heading-anchor'
    heading.tabIndex = -1
    container.append(heading)
    document.body.append(container)

    try {
      await router.push('/docs/frameworks/vue')
      const from = router.currentRoute.value
      await router.push('/docs/frameworks/vue#getting-started')
      const to = router.currentRoute.value

      expect(await router.options.scrollBehavior?.(to, from, null)).toEqual({
        el: heading,
      })
      expect(document.activeElement).toBe(heading)
    } finally {
      container.remove()
    }
  })

  it('preserves scroll when changing query parameters with an unchanged anchor', async () => {
    const router = createWebsiteRouter(createMemoryHistory())
    await router.push('/docs/frameworks/vue#getting-started')
    const from = router.currentRoute.value
    await router.push('/docs/frameworks/vue?example=1#getting-started')
    const to = router.currentRoute.value

    expect(await router.options.scrollBehavior?.(to, from, null)).toBe(false)
  })

  it('preserves scroll for an unknown anchor on the current article', async () => {
    const router = createWebsiteRouter(createMemoryHistory())
    await router.push('/docs/frameworks/vue')
    const from = router.currentRoute.value
    await router.push('/docs/frameworks/vue#unknown-section')
    const to = router.currentRoute.value

    expect(await router.options.scrollBehavior?.(to, from, null)).toBe(false)
  })

  it('resets scroll for an unknown anchor on a different article', async () => {
    const router = createWebsiteRouter(createMemoryHistory())
    await router.push('/docs')
    const from = router.currentRoute.value
    await router.push('/docs/frameworks/vue#unknown-section')
    const to = router.currentRoute.value

    expect(await router.options.scrollBehavior?.(to, from, null)).toEqual({
      top: 0,
      left: 0,
    })
  })

  it('prioritizes saved scroll positions over documentation anchors', async () => {
    const router = createWebsiteRouter(createMemoryHistory())
    await router.push('/docs')
    const from = router.currentRoute.value
    await router.push('/docs/frameworks/vue#getting-started')
    const to = router.currentRoute.value
    const savedPosition = { top: 480, left: 0 }

    expect(await router.options.scrollBehavior?.(to, from, savedPosition)).toEqual(savedPosition)
  })
})
