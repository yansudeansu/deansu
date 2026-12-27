import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import UiSidebar from '../../src/organisms/sidebar/UiSidebar.vue'
import type { UiSidebarGroup, UiSidebarLink } from '../../src/organisms/sidebar/types.js'

const groups: readonly UiSidebarGroup[] = [
  {
    label: 'Getting started',
    links: [
      { href: '/docs', label: 'Introduction' },
      { href: '/docs/installation', label: 'Installation' },
    ],
  },
  {
    label: 'CLI',
    links: [{ href: '/docs/cli', label: 'Usage' }],
  },
]

describe('UiSidebar', () => {
  it('renders grouped accessible navigation and identifies the current page', () => {
    const container = document.createElement('div')
    const app = createApp(UiSidebar, {
      groups,
      currentHref: '/docs/installation',
    })

    app.mount(container)

    try {
      const navigation = container.querySelector('nav')
      const links = Array.from(navigation?.querySelectorAll('a') ?? [])

      expect(navigation?.getAttribute('aria-label')).toBe('Sidebar navigation')
      expect(navigation?.textContent).toContain('Getting started')
      expect(navigation?.textContent).toContain('CLI')

      expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/docs',
        '/docs/installation',
        '/docs/cli',
      ])

      expect(links.map((link) => link.textContent?.trim())).toEqual([
        'Introduction',
        'Installation',
        'Usage',
      ])

      expect(navigation?.querySelectorAll('a[aria-current="page"]')).toHaveLength(1)
      expect(navigation?.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(
        '/docs/installation',
      )
    } finally {
      app.unmount()
    }
  })

  it('supports a custom navigation label and custom links', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiSidebar,
          {
            groups,
            navigationLabel: 'Documentation navigation',
            currentHref: '/docs',
          },
          {
            link: ({
              link,
              current,
            }: {
              readonly link: UiSidebarLink
              readonly current: boolean
            }) =>
              h(
                'a',
                {
                  href: link.href,
                  'aria-current': current ? 'page' : undefined,
                },
                `Custom ${link.label}`,
              ),
          },
        ),
    })

    app.mount(container)

    try {
      const navigation = container.querySelector('nav')

      expect(navigation?.getAttribute('aria-label')).toBe('Documentation navigation')
      expect(navigation?.querySelector('a[aria-current="page"]')?.textContent).toBe(
        'Custom Introduction',
      )
      expect(navigation?.querySelector('a[href="/docs/cli"]')?.textContent).toBe('Custom Usage')
    } finally {
      app.unmount()
    }
  })
})

const collapsibleGroups: readonly UiSidebarGroup[] = [
  {
    label: 'Getting started',
    collapsible: true,
    links: [
      { href: '/docs', label: 'Introduction' },
      { href: '/docs/installation', label: 'Installation' },
    ],
  },
  {
    label: '@deansu/core',
    collapsible: true,
    links: [
      { href: '/docs/core', label: 'Overview' },
      { href: '/docs/core/projects', label: 'Analyzing projects' },
    ],
  },
  {
    label: '@deansu/node',
    collapsible: true,
    links: [{ href: '/docs/node', label: 'Overview' }],
  },
]

describe('collapsible sidebar groups', () => {
  it('initially expands the active group and renders single-link groups directly', () => {
    const container = document.createElement('div')
    const app = createApp(UiSidebar, {
      groups: collapsibleGroups,
      currentHref: '/docs/core/projects',
    })

    app.mount(container)

    try {
      const disclosures = container.querySelectorAll('details')
      const [gettingStarted, core] = disclosures
      const node = container.querySelector('a[href="/docs/node"]')

      expect(disclosures).toHaveLength(2)
      expect(gettingStarted?.open).toBe(false)
      expect(core?.open).toBe(true)
      expect(core?.querySelector('summary')?.textContent?.trim()).toBe('@deansu/core')
      expect(node?.textContent?.trim()).toBe('@deansu/node')
      expect(node?.closest('details')).toBeNull()
      expect(core?.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe(
        '/docs/core/projects',
      )
    } finally {
      app.unmount()
    }
  })

  it('supports independent expansion and manual collapse of the active group', async () => {
    const container = document.createElement('div')
    const app = createApp(UiSidebar, {
      groups: collapsibleGroups,
      currentHref: '/docs/core',
    })

    app.mount(container)

    try {
      const [gettingStarted, core] = container.querySelectorAll('details')

      gettingStarted?.querySelector('summary')?.click()

      await vi.waitFor(() => {
        expect(gettingStarted?.open).toBe(true)
        expect(core?.open).toBe(true)
      })

      core?.querySelector('summary')?.click()

      await vi.waitFor(() => {
        expect(core?.open).toBe(false)
        expect(gettingStarted?.open).toBe(true)
        expect(core?.querySelector('svg path')?.getAttribute('d')).toBe('m9 18 6-6-6-6')
      })
    } finally {
      app.unmount()
    }
  })

  it('expands groups when the current destination changes', async () => {
    const container = document.createElement('div')
    const currentHref = ref('/docs/node')

    const app = createApp({
      render: () =>
        h(UiSidebar, {
          groups: collapsibleGroups,
          currentHref: currentHref.value,
        }),
    })

    app.mount(container)

    try {
      const [gettingStarted, core] = container.querySelectorAll('details')

      expect(gettingStarted?.open).toBe(false)
      expect(core?.open).toBe(false)
      expect(container.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe(
        '@deansu/node',
      )

      currentHref.value = '/docs/core/projects'
      await nextTick()

      expect(core?.open).toBe(true)
      expect(gettingStarted?.open).toBe(false)

      currentHref.value = '/docs/installation'
      await nextTick()

      expect(gettingStarted?.open).toBe(true)
      expect(core?.open).toBe(true)
      expect(container.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe(
        '/docs/installation',
      )
    } finally {
      app.unmount()
    }
  })

  it('preserves custom link rendering for direct and collapsible groups', () => {
    const container = document.createElement('div')

    const app = createApp({
      render: () =>
        h(
          UiSidebar,
          {
            groups: collapsibleGroups,
            currentHref: '/docs/node',
          },
          {
            link: ({
              link,
              current,
            }: {
              readonly link: UiSidebarLink
              readonly current: boolean
            }) =>
              h(
                'a',
                {
                  href: link.href,
                  'aria-current': current ? 'page' : undefined,
                },
                link.label,
              ),
          },
        ),
    })

    app.mount(container)

    try {
      expect(container.querySelector('a[href="/docs/node"]')?.textContent).toBe('@deansu/node')
      expect(container.querySelector('a[href="/docs/node"]')?.getAttribute('aria-current')).toBe(
        'page',
      )
      expect(container.querySelector('a[href="/docs/core"]')?.textContent).toBe('Overview')
    } finally {
      app.unmount()
    }
  })

  it('removes expansion state for removed groups', async () => {
    const container = document.createElement('div')
    const visibleGroups = ref(collapsibleGroups)
    const currentHref = ref('/docs/core')

    const app = createApp({
      render: () =>
        h(UiSidebar, {
          groups: visibleGroups.value,
          currentHref: currentHref.value,
        }),
    })

    app.mount(container)

    try {
      expect(container.querySelectorAll('details')[1]?.open).toBe(true)

      currentHref.value = '/docs/node'
      visibleGroups.value = collapsibleGroups.filter((group) => group.label !== '@deansu/core')
      await nextTick()

      expect(container.querySelectorAll('details')).toHaveLength(1)

      visibleGroups.value = collapsibleGroups
      await nextTick()

      expect(container.querySelectorAll('details')).toHaveLength(2)
      expect(container.querySelectorAll('details')[1]?.open).toBe(false)
    } finally {
      app.unmount()
    }
  })
})
