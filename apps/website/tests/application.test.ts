import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, type App as VueApplication } from 'vue'
import { createMemoryHistory } from 'vue-router'
import manifest from '../../../package.json'
import App from '../src/App.vue'
import { createWebsiteRouter } from '../src/router/index.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

async function mountWebsite(path = '/') {
  const container = document.createElement('div')
  const router = createWebsiteRouter(createMemoryHistory())
  const app = createApp(App)

  document.body.append(container)

  app.use(router)

  await router.push(path)
  await router.isReady()

  app.mount(container)
  mountedApplications.push({ app, container })

  return { container, router }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  window.localStorage.removeItem('deansu-theme')
  document.documentElement.removeAttribute('data-theme')
})

describe('website application', () => {
  it('renders the home page within the accessible application layout', async () => {
    const { container } = await mountWebsite()

    const navigation = container.querySelector('header nav')
    const main = container.querySelector('main#main-content')

    expect(navigation?.getAttribute('aria-label')).toBe('Primary navigation')
    expect(navigation?.querySelector('a')?.getAttribute('href')).toBe('/')
    expect(navigation?.querySelector('a')?.textContent?.trim()).toBe('Deansu')

    expect(main?.querySelector('h1')?.textContent).toBe('Understand your CSS.')
    expect(main?.querySelector('p')?.textContent).toContain(
      'Cross-framework CSS intelligence for developers.',
    )
    expect(main?.querySelector('a')?.getAttribute('href')).toBe(
      'https://github.com/yansudeansu/deansu',
    )
  })

  it('displays the current project version', async () => {
    const { container } = await mountWebsite()

    expect(container.querySelector('.site-version')?.textContent).toBe(`v${manifest.version}`)
  })

  it.each([
    { path: '/docs', name: 'documentation', heading: 'Documentation' },
    { path: '/sandbox', name: 'sandbox', heading: 'Sandbox' },
  ])('navigates to $name through the primary navigation', async ({ path, name, heading }) => {
    const { container, router } = await mountWebsite()

    const link = container.querySelector<HTMLAnchorElement>(`header nav a[href="${path}"]`)

    expect(link).not.toBeNull()
    expect(link?.textContent).toBe(heading)

    link?.click()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe(name)
      expect(container.querySelector('main h1')?.textContent).toBe(heading)
      expect(link?.getAttribute('aria-current')).toBe('page')
    })
  })

  it('renders the not-found page within the shared layout', async () => {
    const { container } = await mountWebsite('/unknown')

    expect(container.querySelector('header nav')).not.toBeNull()
    expect(container.querySelector('main h1')?.textContent).toBe('Page not found')
    expect(container.querySelector('main a')?.textContent).toBe('Return home')
    expect(container.querySelector('main a')?.getAttribute('href')).toBe('/')
  })

  it('navigates home through the not-found page link', async () => {
    const { container, router } = await mountWebsite('/unknown')

    const link = container.querySelector<HTMLAnchorElement>('main a')

    expect(link).not.toBeNull()

    link?.click()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('home')
      expect(container.querySelector('main h1')?.textContent).toBe('Understand your CSS.')
    })
  })

  it('preserves the shared layout when navigating between pages', async () => {
    const { container, router } = await mountWebsite()

    const header = container.querySelector('header')
    const main = container.querySelector('main')

    await router.push('/unknown/nested/path')
    await nextTick()

    expect(container.querySelector('header')).toBe(header)
    expect(container.querySelector('main')).toBe(main)
    expect(main?.querySelector('h1')?.textContent).toBe('Page not found')
  })

  it('applies and persists theme changes through the theme selector', async () => {
    const { container } = await mountWebsite()

    const selector = container.querySelector<HTMLSelectElement>('#theme-preference')

    if (!selector) {
      throw new Error('Theme selector was not rendered')
    }

    expect(selector.value).toBe('system')

    selector.value = 'dark'
    selector.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('deansu-theme')).toBe('dark')

    selector.value = 'system'
    selector.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()

    expect(document.documentElement.dataset.theme).toBe('system')
    expect(window.localStorage.getItem('deansu-theme')).toBe('system')
  })

  it('restores a saved theme preference when the application mounts', async () => {
    window.localStorage.setItem('deansu-theme', 'light')

    const { container } = await mountWebsite()

    const selector = container.querySelector<HTMLSelectElement>('#theme-preference')

    expect(selector?.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
