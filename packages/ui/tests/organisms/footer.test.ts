import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { UiFooter } from '../../src/index.js'

describe('UiFooter', () => {
  it('renders a native footer containing the supplied content and actions', () => {
    const container = document.createElement('div')

    const app = createApp({
      render: () =>
        h(UiFooter, null, {
          default: () => h('span', 'Example Project'),
          actions: () => h('a', { href: '/docs' }, 'Documentation'),
        }),
    })

    app.mount(container)

    try {
      const footer = container.querySelector('footer')

      expect(footer?.querySelector('.ui-footer__content')?.textContent).toBe('Example Project')
      expect(footer?.querySelector('.ui-footer__actions a')?.getAttribute('href')).toBe('/docs')
    } finally {
      app.unmount()
    }
  })

  it('omits the actions container when no actions are supplied', () => {
    const container = document.createElement('div')

    const app = createApp({
      render: () =>
        h(UiFooter, null, {
          default: () => 'Example Project',
        }),
    })

    app.mount(container)

    try {
      expect(container.querySelector('footer')?.textContent?.trim()).toBe('Example Project')
      expect(container.querySelector('.ui-footer__actions')).toBeNull()
    } finally {
      app.unmount()
    }
  })
})
