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

  const triggerElement = container.querySelector<HTMLButtonElement>(
    'header button[aria-haspopup="dialog"]',
  )
  const dialogElement = container.querySelector<HTMLDialogElement>('header dialog')
  const inputElement = container.querySelector<HTMLInputElement>('header input[role="combobox"]')

  if (!triggerElement || !dialogElement || !inputElement) {
    throw new Error('Documentation search was not rendered.')
  }

  const trigger = triggerElement
  const dialog = dialogElement
  const input = inputElement

  async function search(query: string): Promise<void> {
    trigger.click()

    await nextTick()

    input.value = query
    input.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()
  }

  return { container, router, trigger, dialog, input, search }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  window.localStorage.removeItem('deansu-theme')
  document.documentElement.removeAttribute('data-theme')
})

describe('website documentation search', () => {
  it.each(['/', '/docs', '/docs/cli', '/playground', '/changelog'])(
    'renders the documentation search on %s',
    async (path) => {
      const { container, trigger, dialog } = await mountWebsite(path)

      expect(container.querySelector('header [role="search"]')).not.toBeNull()
      expect(trigger.textContent).toContain('Search documentation')
      expect(trigger.hasAttribute('aria-label')).toBe(false)
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(dialog.open).toBe(false)
    },
  )

  it('navigates to a matching documentation article using the keyboard', async () => {
    const { container, router, input, trigger, dialog, search } = await mountWebsite()

    await search('CSS not working')

    const activeOption = container.querySelector('[role="option"][aria-selected="true"]')

    expect(dialog.open).toBe(true)
    expect(activeOption?.textContent).toContain('Investigating style conflicts')

    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    )

    await vi.waitFor(() => {
      const heading = container.querySelector('main h1')

      expect(router.currentRoute.value.name).toBe('documentation-style-conflicts')
      expect(heading?.textContent).toBe('Investigating style conflicts')
      expect(heading?.getAttribute('tabindex')).toBe('-1')
      expect(document.activeElement).toBe(heading)
      expect(input.value).toBe('')
      expect(dialog.open).toBe(false)
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(container.querySelector('header button[aria-haspopup="dialog"]')).toBe(trigger)
      expect(
        container.querySelector('header nav a[href="/docs"]')?.getAttribute('aria-current'),
      ).toBe('location')
    })
  })

  it('navigates to a matching documentation article when clicked', async () => {
    const { container, router, dialog, search } = await mountWebsite('/playground')

    await search('installation')

    const result = container.querySelector<HTMLButtonElement>(
      '[role="option"][aria-selected="true"]',
    )

    expect(result?.textContent).toContain('Installation')

    result?.click()

    await vi.waitFor(() => {
      const heading = container.querySelector('main h1')

      expect(router.currentRoute.value.name).toBe('documentation-installation')
      expect(heading?.textContent).toBe('Installation')
      expect(document.activeElement).toBe(heading)
      expect(dialog.open).toBe(false)
      expect(container.querySelector('[role="listbox"]')).toBeNull()
    })
  })

  it('displays an appropriate message when no documentation matches', async () => {
    const { container, search } = await mountWebsite()

    await search('nonexistent-documentation-topic')

    expect(container.querySelector('[role="option"]')).toBeNull()
    expect(container.querySelector('header [role="status"]')?.textContent?.trim()).toBe(
      'No matching documentation found.',
    )
  })

  it('dismisses search without navigating or losing keyboard focus', async () => {
    const { router, dialog, trigger, input, search } = await mountWebsite('/playground')

    await search('installation')

    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))

    await nextTick()

    expect(router.currentRoute.value.name).toBe('playground')
    expect(dialog.open).toBe(false)
    expect(input.value).toBe('installation')
    expect(document.activeElement).toBe(trigger)
  })

  it.each([
    { path: '/docs', current: 'page' },
    { path: '/docs/installation', current: 'location' },
    { path: '/docs/cli/commands', current: 'location' },
    { path: '/playground', current: null },
  ])('indicates the current documentation section on $path', async ({ path, current }) => {
    const { container } = await mountWebsite(path)

    expect(
      container.querySelector('header nav a[href="/docs"]')?.getAttribute('aria-current'),
    ).toBe(current)
  })
})

describe('website navigation focus', () => {
  it('moves focus to the destination heading after primary navigation', async () => {
    const { container, router } = await mountWebsite()

    const link = container.querySelector<HTMLAnchorElement>('header nav a[href="/playground"]')

    if (!link) {
      throw new Error('Playground navigation link was not rendered.')
    }

    link.focus()
    link.click()

    await vi.waitFor(() => {
      const heading = container.querySelector('main h1')

      expect(router.currentRoute.value.name).toBe('playground')
      expect(heading?.textContent).toBe('Playground')
      expect(heading?.getAttribute('tabindex')).toBe('-1')
      expect(document.activeElement).toBe(heading)
      expect(link.getAttribute('aria-current')).toBe('page')
    })
  })

  it('preserves focus when only query parameters change', async () => {
    const { router, trigger } = await mountWebsite('/docs')

    trigger.focus()

    await router.push({
      path: '/docs',
      query: { example: 'true' },
    })

    await nextTick()

    expect(document.activeElement).toBe(trigger)
  })
})
