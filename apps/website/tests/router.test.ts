import { describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import DefaultLayout from '../src/layouts/DefaultLayout.vue'
import HomePage from '../src/pages/HomePage.vue'
import DocumentationPage from '../src/pages/DocumentationPage.vue'
import SandboxPage from '../src/pages/SandboxPage.vue'
import NotFoundPage from '../src/pages/NotFoundPage.vue'
import { createWebsiteRouter } from '../src/router/index.js'

describe('createWebsiteRouter', () => {
  it.each([
    { path: '/', name: 'home', component: HomePage },
    { path: '/docs', name: 'documentation', component: DocumentationPage },
    { path: '/sandbox', name: 'sandbox', component: SandboxPage },
  ])('resolves $name within the default layout', ({ path, name, component }) => {
    const router = createWebsiteRouter(createMemoryHistory())
    const route = router.resolve(path)

    expect(route.name).toBe(name)
    expect(route.matched.map((record) => record.components?.default)).toEqual([
      DefaultLayout,
      component,
    ])
  })

  it.each([
    { name: 'home', path: '/' },
    { name: 'documentation', path: '/docs' },
    { name: 'sandbox', path: '/sandbox' },
  ])('resolves the named $name route', ({ name, path }) => {
    const router = createWebsiteRouter(createMemoryHistory())

    expect(router.resolve({ name }).href).toBe(path)
  })

  it.each(['/unknown', '/unknown/nested/path'])(
    'resolves an unknown path within the default layout: %s',
    (path) => {
      const router = createWebsiteRouter(createMemoryHistory())
      const route = router.resolve(path)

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
})
