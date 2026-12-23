import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiHero from '../../src/organisms/hero/UiHero.vue'

describe('UiHero', () => {
  it('renders an accessible heading and description', () => {
    const container = document.createElement('div')
    const app = createApp(UiHero, {
      title: 'Example Project',
      description: 'Example description.',
    })

    app.mount(container)

    try {
      const section = container.querySelector('section')
      const heading = container.querySelector('h1')

      expect(heading?.textContent?.trim()).toBe('Example Project')
      expect(section?.getAttribute('aria-labelledby')).toBe(heading?.id)
      expect(container.querySelector('p')?.textContent?.trim()).toBe('Example description.')
    } finally {
      app.unmount()
    }
  })

  it('supports custom actions and preview content', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiHero,
          { title: 'Example Project' },
          {
            actions: () => h('a', { href: '/docs' }, 'Documentation'),
            preview: () => h('pre', 'Example source code'),
          },
        ),
    })

    app.mount(container)

    try {
      expect(container.querySelector('a')?.getAttribute('href')).toBe('/docs')
      expect(container.querySelector('pre')?.textContent).toBe('Example source code')
      expect(container.querySelector('.ui-hero--with-preview')).not.toBeNull()
    } finally {
      app.unmount()
    }
  })
})
