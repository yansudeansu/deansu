import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { UiHeadingAnchor, UiLink, UiText } from '../../src/index.js'

describe('UiHeadingAnchor', () => {
  it.each([1, 2, 3, 4, 5, 6] as const)(
    'renders a native h%i element with an accessible permalink',
    (level) => {
      const container = document.createElement('div')
      const app = createApp({
        render: () =>
          h(
            UiHeadingAnchor,
            {
              level,
              id: 'source-mapping',
              href: '#source-mapping',
              label: 'Link to Source mapping',
            },
            () => 'Source mapping',
          ),
      })

      app.mount(container)

      try {
        const heading = container.firstElementChild
        const link = heading?.querySelector('a')

        expect(heading?.tagName).toBe(`H${level}`)
        expect(heading?.id).toBe('source-mapping')
        expect(heading?.getAttribute('tabindex')).toBe('-1')
        expect(heading?.textContent?.trim()).toBe('Source mapping')
        expect(heading?.classList.contains('ui-heading-anchor')).toBe(true)
        expect(heading?.querySelectorAll('a')).toHaveLength(1)
        expect(link?.textContent?.trim()).toBe('Source mapping')
        expect(link?.getAttribute('href')).toBe('#source-mapping')
        expect(link?.hasAttribute('aria-label')).toBe(false)
        expect(link?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
        expect(link?.querySelectorAll('svg path')).toHaveLength(2)
      } finally {
        app.unmount()
      }
    },
  )

  it('supports display typography and formatted heading content', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiHeadingAnchor,
          {
            level: 2,
            variant: 'display',
            id: 'api-reference',
            href: '/docs/packages/core#api-reference',
            label: 'Link to API reference',
          },
          () => h(UiText, { as: 'span', variant: 'code' }, () => 'createProjectAnalyzer'),
        ),
    })

    app.mount(container)

    try {
      const heading = container.querySelector('h2')

      expect(heading?.classList.contains('ui-heading--display')).toBe(true)
      expect(heading?.querySelector('a span.ui-text--code')?.textContent).toBe(
        'createProjectAnalyzer',
      )
      expect(heading?.querySelector('a')?.getAttribute('href')).toBe(
        '/docs/packages/core#api-reference',
      )
    } finally {
      app.unmount()
    }
  })

  it('preserves authored links in icon-only mode', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiHeadingAnchor,
          {
            level: 2,
            id: 'api-reference',
            href: '#api-reference',
            label: 'Link to API reference',
            iconOnly: true,
          },
          () => h(UiLink, { href: '/docs/packages/core' }, () => 'API reference'),
        ),
    })

    app.mount(container)

    try {
      const heading = container.querySelector('h2')
      const links = heading?.querySelectorAll('a')

      expect(links).toHaveLength(2)
      expect(heading?.querySelector('a a')).toBeNull()
      expect(links?.[0]?.getAttribute('href')).toBe('/docs/packages/core')
      expect(links?.[0]?.textContent).toBe('API reference')
      expect(links?.[1]?.getAttribute('href')).toBe('#api-reference')
      expect(links?.[1]?.getAttribute('aria-label')).toBe('Link to API reference')
      expect(links?.[1]?.querySelector('svg')).not.toBeNull()
    } finally {
      app.unmount()
    }
  })

  it('forwards the native click event without preventing navigation', () => {
    const container = document.createElement('div')
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const app = createApp({
      render: () =>
        h(
          UiHeadingAnchor,
          {
            level: 2,
            id: 'configuration',
            href: '#configuration',
            label: 'Link to Configuration',
            onClick,
          },
          () => 'Configuration',
        ),
    })

    app.mount(container)

    try {
      const link = container.querySelector('a')
      const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      })

      link?.dispatchEvent(event)

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onClick).toHaveBeenCalledWith(event)
      expect(event.defaultPrevented).toBe(false)
    } finally {
      app.unmount()
    }
  })

  it('allows consumers to handle navigation', () => {
    const container = document.createElement('div')
    const onClick = vi.fn((event: MouseEvent) => {
      event.preventDefault()
    })

    const app = createApp({
      render: () =>
        h(
          UiHeadingAnchor,
          {
            level: 2,
            id: 'configuration',
            href: '#configuration',
            label: 'Link to Configuration',
            onClick,
          },
          () => 'Configuration',
        ),
    })

    app.mount(container)

    try {
      const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      })

      container.querySelector('a')?.dispatchEvent(event)

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(event.defaultPrevented).toBe(true)
    } finally {
      app.unmount()
    }
  })

  it('updates the heading and permalink when its properties change', async () => {
    const container = document.createElement('div')
    const id = ref('overview')

    const app = createApp({
      render: () =>
        h(
          UiHeadingAnchor,
          {
            level: 2,
            id: id.value,
            href: `#${id.value}`,
            label: `Link to ${id.value}`,
          },
          () => id.value,
        ),
    })

    app.mount(container)

    try {
      id.value = 'configuration'
      await nextTick()

      expect(container.querySelector('h2')?.id).toBe('configuration')
      expect(container.querySelector('a')?.getAttribute('href')).toBe('#configuration')
      expect(container.querySelector('a')?.hasAttribute('aria-label')).toBe(false)
      expect(container.querySelector('a')?.textContent?.trim()).toBe('configuration')
    } finally {
      app.unmount()
    }
  })
})
