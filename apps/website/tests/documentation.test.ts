import { describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createMemoryHistory } from 'vue-router'
import App from '../src/App.vue'
import { createWebsiteRouter } from '../src/router/index.js'

describe('website documentation', () => {
  it('navigates between articles while preserving the documentation sidebar', async () => {
    const container = document.createElement('div')
    const router = createWebsiteRouter(createMemoryHistory())
    const app = createApp(App)

    document.body.append(container)

    app.use(router)

    await router.push('/docs')
    await router.isReady()

    app.mount(container)

    try {
      const navigation = container.querySelector('nav[aria-label="Documentation navigation"]')
      const installationLink = navigation?.querySelector<HTMLAnchorElement>(
        'a[href="/docs/installation"]',
      )

      expect(navigation).not.toBeNull()
      expect(navigation?.querySelector('a[aria-current="page"]')?.textContent).toBe('Introduction')
      expect(container.querySelector('main article h1')?.textContent).toBe('Documentation')
      expect(installationLink).not.toBeNull()

      installationLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-installation')
        expect(container.querySelector('main article h1')?.textContent).toBe('Installation')
        expect(installationLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(container.querySelector('main article pre code')?.textContent).toContain('git clone')
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })
})
