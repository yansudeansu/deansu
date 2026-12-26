import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, type App as VueApplication } from 'vue'
import { createMemoryHistory } from 'vue-router'
import App from '../src/App.vue'
import DefaultLayout from '../src/layouts/DefaultLayout.vue'
import { createWebsiteRouter } from '../src/router/index.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

async function mountWebsite(path = '/') {
  const container = document.createElement('div')
  const router = createWebsiteRouter(createMemoryHistory())
  const app = createApp(App)

  router.addRoute({
    path: '/focus-fixtures',
    component: DefaultLayout,
    children: [
      {
        path: 'heading',
        component: {
          render: () => h('h1', 'Page heading'),
        },
      },
      {
        path: 'without-heading',
        component: {
          render: () => h('p', 'Page without a heading.'),
        },
      },
      {
        path: 'focusable-heading',
        component: {
          render: () => h('h1', { tabindex: 0 }, 'Focusable heading'),
        },
      },
    ],
  })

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

describe('website navigation focus', () => {
  it('focuses the destination page heading after navigation', async () => {
    const { container, router } = await mountWebsite()

    await router.push('/playground')
    await nextTick()

    const heading = container.querySelector('main h1')

    expect(heading?.textContent).toBe('Playground')
    expect(heading?.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(heading)
  })

  it('focuses the destination heading when navigating between documentation articles', async () => {
    const { container, router } = await mountWebsite('/docs')

    await router.push('/docs/installation')
    await nextTick()

    const heading = container.querySelector('main h1')

    expect(heading?.textContent).toBe('Installation')
    expect(heading?.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(heading)
  })

  it('focuses the main content when the destination does not contain a heading', async () => {
    const { container, router } = await mountWebsite('/focus-fixtures/heading')

    await router.push('/focus-fixtures/without-heading')
    await nextTick()

    const main = container.querySelector('main#main-content')

    expect(main).not.toBeNull()
    expect(main?.querySelector('h1')).toBeNull()
    expect(main?.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(main)
  })

  it('preserves an existing tabindex on the destination heading', async () => {
    const { container, router } = await mountWebsite('/focus-fixtures/heading')

    await router.push('/focus-fixtures/focusable-heading')
    await nextTick()

    const heading = container.querySelector('main h1')

    expect(heading?.textContent).toBe('Focusable heading')
    expect(heading?.getAttribute('tabindex')).toBe('0')
    expect(document.activeElement).toBe(heading)
  })

  it('preserves focus when only the route query changes', async () => {
    const { container, router } = await mountWebsite('/playground')

    const link = container.querySelector<HTMLAnchorElement>('header nav a[href="/playground"]')

    if (!link) {
      throw new Error('Playground navigation link was not rendered.')
    }

    link.focus()

    await router.push('/playground?example=1')
    await nextTick()

    expect(router.currentRoute.value.query).toEqual({ example: '1' })
    expect(document.activeElement).toBe(link)
  })

  it('preserves focus when no main content destination is available', async () => {
    const { container, router } = await mountWebsite()

    const main = container.querySelector('main#main-content')
    const link = container.querySelector<HTMLAnchorElement>('header nav a[href="/playground"]')

    if (!main || !link) {
      throw new Error('Application layout was not rendered.')
    }

    main.removeAttribute('id')
    link.focus()

    await router.push('/playground')
    await nextTick()

    expect(router.currentRoute.value.name).toBe('playground')
    expect(document.getElementById('main-content')).toBeNull()
    expect(document.activeElement).toBe(link)
  })
})
