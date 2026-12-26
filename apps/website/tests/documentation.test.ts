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
      const vueLink = navigation?.querySelector<HTMLAnchorElement>('a[href="/docs/frameworks/vue"]')

      expect(navigation).not.toBeNull()
      expect(navigation?.querySelector('a[aria-current="page"]')?.textContent).toBe('Introduction')
      expect(container.querySelector('main article h1')?.textContent).toBe('Documentation')
      expect(installationLink).not.toBeNull()
      expect(vueLink).not.toBeNull()
      expect(container.querySelector('main article a[href="/docs/frameworks/vue"]')).not.toBeNull()

      installationLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-installation')
        expect(container.querySelector('main article h1')?.textContent).toBe('Installation')
        expect(installationLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(container.querySelector('main article pre code')?.textContent).toContain('git clone')

      vueLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-frameworks-vue')
        expect(container.querySelector('main article h1')?.textContent).toBe(
          'Vue single-file components',
        )
        expect(vueLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(installationLink?.hasAttribute('aria-current')).toBe(false)
      expect(container.querySelector('main article')?.textContent).toContain(
        'Vue analysis is not yet available',
      )

      const codeExamples = Array.from(container.querySelectorAll('main article pre code'))

      expect(
        codeExamples.some((example) => example.textContent?.includes('@deansu/adapter-vue')),
      ).toBe(true)
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })
})
