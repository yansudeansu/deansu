import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, type App as VueApplication } from 'vue'
import { createMemoryHistory } from 'vue-router'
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
})

describe('website application', () => {
  it('renders the home page within the accessible application layout', async () => {
    const { container } = await mountWebsite()

    const navigation = container.querySelector('header nav')
    const main = container.querySelector('main#main-content')

    expect(navigation?.getAttribute('aria-label')).toBe('Primary navigation')
    expect(navigation?.querySelector('a')?.getAttribute('href')).toBe('/')
    expect(navigation?.querySelector('a')?.textContent).toBe('Deansu')

    expect(main?.querySelector('h1')?.textContent).toBe('Deansu')
    expect(main?.querySelector('p')?.textContent).toBe(
      'Cross-framework CSS intelligence for developers.',
    )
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
      expect(container.querySelector('main h1')?.textContent).toBe('Deansu')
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
})
