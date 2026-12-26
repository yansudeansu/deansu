import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiHeader from '../../src/organisms/header/UiHeader.vue'
import type { UiHeaderLink } from '../../src/organisms/header/types.js'

describe('UiHeader', () => {
  it('renders accessible primary navigation and links', () => {
    const container = document.createElement('div')
    const app = createApp(UiHeader, {
      links: [
        { href: '/docs', label: 'Documentation' },
        { href: '/playground', label: 'Playground' },
      ],
    })

    app.mount(container)

    try {
      const navigation = container.querySelector('header nav')
      const links = Array.from(navigation?.querySelectorAll('a') ?? [])

      expect(navigation?.getAttribute('aria-label')).toBe('Primary navigation')
      expect(links.map((link) => link.getAttribute('href'))).toEqual(['/docs', '/playground'])
      expect(links.map((link) => link.textContent)).toEqual(['Documentation', 'Playground'])
    } finally {
      app.unmount()
    }
  })

  it('supports custom branding, navigation links and actions', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiHeader,
          {
            links: [{ href: '/docs', label: 'Documentation' }],
            navigationLabel: 'Project navigation',
          },
          {
            logo: () => h('a', { href: '/' }, 'Example Project'),
            link: ({ link }: { readonly link: UiHeaderLink }) =>
              h('a', { href: link.href, 'aria-current': 'page' }, link.label),
            actions: () => h('span', 'v1.0.0'),
          },
        ),
    })

    app.mount(container)

    try {
      const navigation = container.querySelector('header nav')

      expect(navigation?.getAttribute('aria-label')).toBe('Project navigation')
      expect(navigation?.querySelector('a[href="/"]')?.textContent).toBe('Example Project')
      expect(navigation?.querySelector('a[aria-current="page"]')?.textContent).toBe('Documentation')
      expect(container.querySelector('header')?.textContent).toContain('v1.0.0')
    } finally {
      app.unmount()
    }
  })
})
