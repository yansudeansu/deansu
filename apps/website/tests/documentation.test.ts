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
      const configurationLink = navigation?.querySelector<HTMLAnchorElement>(
        'a[href="/docs/configuration"]',
      )
      const reactLink = navigation?.querySelector<HTMLAnchorElement>(
        'a[href="/docs/frameworks/react"]',
      )
      const vueLink = navigation?.querySelector<HTMLAnchorElement>('a[href="/docs/frameworks/vue"]')
      const svelteLink = navigation?.querySelector<HTMLAnchorElement>(
        'a[href="/docs/frameworks/svelte"]',
      )
      const angularLink = navigation?.querySelector<HTMLAnchorElement>(
        'a[href="/docs/frameworks/angular"]',
      )

      expect(navigation).not.toBeNull()
      expect(navigation?.querySelector('a[aria-current="page"]')?.textContent).toBe('Introduction')
      expect(container.querySelector('main article h1')?.textContent).toBe('Documentation')
      expect(installationLink).not.toBeNull()
      expect(configurationLink).not.toBeNull()
      expect(container.querySelector('main article a[href="/docs/configuration"]')).not.toBeNull()
      expect(reactLink).not.toBeNull()
      expect(
        container.querySelector('main article a[href="/docs/frameworks/react"]'),
      ).not.toBeNull()
      expect(vueLink).not.toBeNull()
      expect(container.querySelector('main article a[href="/docs/frameworks/vue"]')).not.toBeNull()

      expect(svelteLink).not.toBeNull()
      expect(
        container.querySelector('main article a[href="/docs/frameworks/svelte"]'),
      ).not.toBeNull()

      expect(angularLink).not.toBeNull()
      expect(
        container.querySelector('main article a[href="/docs/frameworks/angular"]'),
      ).not.toBeNull()

      installationLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-installation')
        expect(container.querySelector('main article h1')?.textContent).toBe('Installation')
        expect(installationLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(container.querySelector('main article pre code')?.textContent).toContain('git clone')

      configurationLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-configuration')
        expect(container.querySelector('main article h1')?.textContent).toBe(
          'Project configuration',
        )
        expect(configurationLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(installationLink?.hasAttribute('aria-current')).toBe(false)
      expect(container.querySelector('main article')?.textContent).toContain('deansu.config.json')

      reactLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-frameworks-react')
        expect(container.querySelector('main article h1')?.textContent).toBe('React JSX and TSX')
        expect(reactLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)

      expect(
        Array.from(container.querySelectorAll('main article pre code')).some((example) =>
          example.textContent?.includes('@deansu/adapter-react'),
        ),
      ).toBe(true)

      expect(container.querySelector('main article')?.textContent).toMatch(
        /The React adapter is available through the programmatic API,\s+the CLI in the source workspace, and the interactive playground/,
      )
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The playground analyzes source files locally without running the application/,
      )
      expect(container.querySelector('main article a[href="/playground"]')).not.toBeNull()

      for (const section of ['elements', 'components', 'styles', 'resources']) {
        const href = `/docs/frameworks/react/${section}`

        expect(navigation?.querySelector(`a[href="${href}"]`)).not.toBeNull()
        expect(container.querySelector(`main article a[href="${href}"]`)).not.toBeNull()
      }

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
      expect(reactLink?.hasAttribute('aria-current')).toBe(false)
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The Vue adapter is available through the programmatic API,\s+the CLI in the source workspace, and the interactive playground/,
      )
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The playground analyzes source files locally without running the application/,
      )
      expect(container.querySelector('main article a[href="/playground"]')).not.toBeNull()

      const codeExamples = Array.from(container.querySelectorAll('main article pre code'))

      expect(
        codeExamples.some((example) => example.textContent?.includes('@deansu/adapter-vue')),
      ).toBe(true)

      svelteLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-frameworks-svelte')
        expect(container.querySelector('main article h1')?.textContent).toBe('Svelte components')
        expect(svelteLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(vueLink?.hasAttribute('aria-current')).toBe(false)
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The Svelte adapter is available through the programmatic API,\s+the CLI in the source workspace, and the interactive playground/,
      )
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The playground analyzes source files locally without running the application/,
      )
      expect(container.querySelector('main article a[href="/playground"]')).not.toBeNull()

      expect(
        Array.from(container.querySelectorAll('main article pre code')).some((example) =>
          example.textContent?.includes('@deansu/adapter-svelte'),
        ),
      ).toBe(true)

      for (const section of ['templates', 'styles', 'boundaries']) {
        const href = `/docs/frameworks/svelte/${section}`

        expect(navigation?.querySelector(`a[href="${href}"]`)).not.toBeNull()
        expect(container.querySelector(`main article a[href="${href}"]`)).not.toBeNull()
      }

      angularLink?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe('documentation-frameworks-angular')
        expect(angularLink?.getAttribute('aria-current')).toBe('page')
      })

      expect(container.querySelector('nav[aria-label="Documentation navigation"]')).toBe(navigation)
      expect(vueLink?.hasAttribute('aria-current')).toBe(false)
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The Angular adapter is available through the programmatic API,\s+the CLI in the source workspace, and the interactive playground/,
      )
      expect(container.querySelector('main article')?.textContent).toMatch(
        /The playground analyzes source files locally without running the application/,
      )
      expect(container.querySelector('main article a[href="/playground"]')).not.toBeNull()

      expect(
        Array.from(container.querySelectorAll('main article pre code')).some((example) =>
          example.textContent?.includes('@deansu/adapter-angular'),
        ),
      ).toBe(true)

      for (const section of ['elements', 'components', 'styles', 'resources']) {
        const href = `/docs/frameworks/angular/${section}`

        expect(navigation?.querySelector(`a[href="${href}"]`)).not.toBeNull()
        expect(container.querySelector(`main article a[href="${href}"]`)).not.toBeNull()
      }
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })

  it.each([
    '/docs/frameworks/react',
    '/docs/frameworks/vue',
    '/docs/frameworks/svelte',
    '/docs/frameworks/angular',
  ])('opens the active sidebar group for a direct section URL: %s', async (path) => {
    const container = document.createElement('div')
    const router = createWebsiteRouter(createMemoryHistory())
    const app = createApp(App)

    document.body.append(container)
    app.use(router)

    await router.push(`${path}#getting-started`)
    await router.isReady()

    app.mount(container)

    try {
      const activeLink = container.querySelector(
        'nav[aria-label="Documentation navigation"] a[aria-current="page"]',
      )
      const group = activeLink?.closest('details')
      const heading = container.querySelector('main article h2#getting-started')

      expect(activeLink?.getAttribute('href')).toBe(path)
      expect(group?.open).toBe(true)
      expect(heading).not.toBeNull()
      expect(router.currentRoute.value.hash).toBe('#getting-started')
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })

  it('navigates through heading text while preserving query parameters', async () => {
    const container = document.createElement('div')
    const router = createWebsiteRouter(createMemoryHistory())
    const app = createApp(App)

    document.body.append(container)
    app.use(router)

    await router.push('/docs/frameworks/vue?example=1')
    await router.isReady()

    app.mount(container)

    try {
      const heading = container.querySelector('main article h2#getting-started')
      const link = heading?.querySelector<HTMLAnchorElement>('a')

      expect(link?.textContent?.trim()).toBe('Getting started')
      expect(link?.getAttribute('href')).toBe('/docs/frameworks/vue?example=1#getting-started')

      link?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.fullPath).toBe(
          '/docs/frameworks/vue?example=1#getting-started',
        )
        expect(document.activeElement).toBe(heading)
      })
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })

  it('navigates through the article title while preserving query parameters', async () => {
    const container = document.createElement('div')
    const router = createWebsiteRouter(createMemoryHistory())
    const app = createApp(App)

    document.body.append(container)
    app.use(router)

    await router.push('/docs/styling/css/rules?example=1')
    await router.isReady()

    app.mount(container)

    try {
      const heading = container.querySelector('main article h1#rules-and-styling-contexts')
      const link = heading?.querySelector<HTMLAnchorElement>('a')

      expect(container.querySelectorAll('main article h1')).toHaveLength(1)
      expect(link?.textContent?.trim()).toBe('Rules and styling contexts')
      expect(link?.getAttribute('href')).toBe(
        '/docs/styling/css/rules?example=1#rules-and-styling-contexts',
      )

      link?.click()

      await vi.waitFor(() => {
        expect(router.currentRoute.value.fullPath).toBe(
          '/docs/styling/css/rules?example=1#rules-and-styling-contexts',
        )
        expect(document.activeElement).toBe(heading)
      })
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })
})
