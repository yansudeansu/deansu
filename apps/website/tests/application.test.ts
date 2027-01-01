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

  vi.unstubAllEnvs()
  window.localStorage.removeItem('deansu-theme')
  document.documentElement.removeAttribute('data-theme')
})

describe('website application', () => {
  it('renders the home page within the accessible application layout', async () => {
    const { container } = await mountWebsite()

    const navigation = container.querySelector('header nav')
    const main = container.querySelector('main#main-content')
    const footer = container.querySelector('footer')
    const license = footer?.querySelector('a')

    expect(navigation?.getAttribute('aria-label')).toBe('Primary navigation')
    expect(navigation?.querySelector('a')?.getAttribute('href')).toBe('/')
    expect(navigation?.querySelector('a')?.textContent?.trim()).toBe('Deansu')

    expect(main?.querySelector('h1')?.textContent).toBe('Understand your CSS.')
    expect(main?.querySelector('p')?.textContent).toContain(
      'Cross-framework CSS intelligence for developers.',
    )
    expect(main?.querySelector('a')?.getAttribute('href')).toBe('/playground')
    expect(
      main?.querySelector('a[href="https://github.com/yansudeansu/deansu"]')?.textContent?.trim(),
    ).toBe('View on GitHub')

    expect(footer?.textContent).toContain('© 2026 yansudeansu')
    expect(license?.textContent).toBe('MIT License')
    expect(license?.getAttribute('href')).toBe(
      'https://github.com/yansudeansu/deansu/blob/master/LICENSE',
    )
    expect(footer?.textContent).not.toContain('Third-party licenses')
    expect(footer?.querySelector('legend')?.textContent).toBe('Appearance')
    expect(footer?.querySelector('nav')?.getAttribute('aria-label')).toBe('Footer navigation')
  })

  it('links to distributed licenses in production', async () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('BASE_URL', '/')

    const { container } = await mountWebsite()

    const license = container.querySelector('footer a[href="/LICENSE"]')
    const notices = container.querySelector('footer a[href="/THIRD-PARTY-LICENSES.txt"]')

    expect(license?.textContent?.trim()).toBe('MIT License')
    expect(notices?.textContent?.trim()).toBe('Third-party licenses')
  })

  it('provides project links in the footer', async () => {
    const { container } = await mountWebsite()

    const github = container.querySelector(
      'footer nav a[href="https://github.com/yansudeansu/deansu"]',
    )
    const storybook = container.querySelector(
      'footer nav a[href="https://yansudeansu.github.io/deansu/storybook/"]',
    )

    expect(github?.textContent?.trim()).toBe('GitHub')
    expect(storybook?.textContent?.trim()).toBe('Storybook')
  })

  it('shows the Card cascade using the shared read-only inspector', async () => {
    const { container } = await mountWebsite()

    await vi.waitFor(
      () => {
        expect(container.querySelector('.analysis-preview .ui-cascade-inspector')).not.toBeNull()
      },
      { timeout: 5000 },
    )

    const preview = container.querySelector('.analysis-preview')
    const rows = preview?.querySelectorAll('.ui-cascade-declaration')

    expect(preview?.textContent).toContain('Cascade example')
    expect(preview?.textContent).toContain('Card - Static analysis')
    expect(preview?.textContent).toContain('article.card')
    expect(preview?.textContent).toContain('src/index.html:10:1')
    expect(preview?.textContent).toContain('Established priority')
    expect(rows).toHaveLength(6)
    expect(rows?.[0]?.textContent).toContain('src/components/card.css:2:3')
    expect(rows?.[0]?.textContent).toContain('#2457a6')
    expect(rows?.[1]?.textContent).toContain('styles/global.css:10:3')
    expect(rows?.[1]?.textContent).toContain('#222')
    expect(preview?.querySelectorAll('.ui-cascade-declaration--leading')).toHaveLength(2)
    expect(preview?.querySelectorAll('.ui-cascade-declaration--lower')).toHaveLength(2)
    expect(preview?.querySelectorAll('.ui-cascade-declaration--neutral')).toHaveLength(2)

    const locations = Array.from(
      preview?.querySelectorAll('.ui-source-location--read-only') ?? [],
      (node) => node.textContent?.trim(),
    )

    expect(locations).toHaveLength(8)
    expect(locations).toContain('styles/tokens.css:2:3')

    expect(preview?.textContent).toContain('padding: var(--card-spacing)')
    expect(preview?.textContent).toContain('Substituted value')
    expect(preview?.textContent).toContain('1rem')

    expect(preview?.querySelector('button.ui-source-location')).toBeNull()
    expect(preview?.querySelector('iframe, .cm-editor')).toBeNull()
    expect(preview?.textContent).not.toContain('Browse elements')
    expect(preview?.textContent).toContain('Highest priority')
    expect(preview?.textContent).not.toContain('article.card (')

    expect(container.querySelector('main a[href="/playground"]')?.textContent?.trim()).toBe(
      'Open playground',
    )
  })

  it('displays the current project version', async () => {
    const { container } = await mountWebsite()

    expect(container.querySelector('.site-version')?.textContent?.trim()).toBe(
      `v${manifest.version}`,
    )
  })

  it('does not display a deployment badge in production', async () => {
    const { container } = await mountWebsite()

    expect(container.querySelector('header .ui-badge')).toBeNull()
  })

  it.each([
    {
      environment: 'development',
      label: 'Development',
      variant: 'warning',
    },
    {
      environment: 'preview',
      label: 'Preview',
      variant: 'info',
    },
  ])(
    'identifies $environment deployments in the header',
    async ({ environment, label, variant }) => {
      vi.stubGlobal('__DEANSU_DEPLOYMENT_ENVIRONMENT__', environment)

      const { container } = await mountWebsite()
      const badge = container.querySelector('header .ui-badge')

      expect(badge?.textContent?.trim()).toBe(label)
      expect(badge?.classList.contains(`ui-badge--${variant}`)).toBe(true)
      expect(container.querySelectorAll('header .ui-badge')).toHaveLength(1)
      expect(container.querySelector('.site-version')?.textContent?.trim()).toBe(
        `v${manifest.version}`,
      )
    },
  )

  it.each([
    { path: '/docs', name: 'documentation', heading: 'Documentation' },
    { path: '/playground', name: 'playground', heading: 'Playground' },
    { path: '/changelog', name: 'changelog', heading: 'Changelog' },
  ])('navigates to $name through the primary navigation', async ({ path, name, heading }) => {
    const { container, router } = await mountWebsite()

    const link = container.querySelector<HTMLAnchorElement>(`header nav a[href="${path}"]`)

    expect(link).not.toBeNull()
    expect(link?.textContent).toBe(heading)

    link?.click()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe(name)
      expect(container.querySelector('main h1')?.textContent?.trim()).toBe(heading)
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
    const footer = container.querySelector('footer')

    await router.push('/unknown/nested/path')
    await nextTick()

    expect(container.querySelector('header')).toBe(header)
    expect(container.querySelector('main')).toBe(main)
    expect(container.querySelector('footer')).toBe(footer)
    expect(main?.querySelector('h1')?.textContent).toBe('Page not found')
  })

  it('applies and persists theme changes through the theme switcher', async () => {
    const { container } = await mountWebsite()

    const radios = Array.from(
      container.querySelectorAll<HTMLInputElement>('footer input[type="radio"]'),
    )
    const dark = radios.find((radio) => radio.value === 'dark')
    const system = radios.find((radio) => radio.value === 'system')

    if (!dark || !system) {
      throw new Error('Theme switcher was not rendered.')
    }

    expect(system.checked).toBe(true)

    dark.click()
    await nextTick()

    expect(dark.checked).toBe(true)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('deansu-theme')).toBe('dark')

    system.click()
    await nextTick()

    expect(system.checked).toBe(true)
    expect(document.documentElement.dataset.theme).toBe('system')
    expect(window.localStorage.getItem('deansu-theme')).toBe('system')
  })

  it('restores a saved theme preference when the application mounts', async () => {
    window.localStorage.setItem('deansu-theme', 'light')

    const { container } = await mountWebsite()

    const selected = container.querySelector<HTMLInputElement>('footer input[type="radio"]:checked')

    expect(selected?.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
