import { describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import DefaultLayout from '../src/layouts/DefaultLayout.vue'
import HomePage from '../src/pages/HomePage.vue'
import NotFoundPage from '../src/pages/NotFoundPage.vue'
import { createWebsiteRouter } from '../src/router/index.js'

describe('createWebsiteRouter', () => {
  it('resolves the home page within the default layout', () => {
    const router = createWebsiteRouter(createMemoryHistory())
    const route = router.resolve('/')

    expect(route.name).toBe('home')
    expect(route.matched.map((record) => record.components?.default)).toEqual([
      DefaultLayout,
      HomePage,
    ])
  })

  it('resolves the named home route', () => {
    const router = createWebsiteRouter(createMemoryHistory())

    expect(router.resolve({ name: 'home' }).href).toBe('/')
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
