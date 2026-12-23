import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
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
