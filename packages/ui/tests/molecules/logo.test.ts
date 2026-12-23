import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { UiLogo } from '../../src/index.js'

describe('UiLogo', () => {
  it('renders the supplied brand name without an icon', () => {
    const container = document.createElement('div')
    const app = createApp(UiLogo, {
      name: 'Example Project',
    })

    app.mount(container)

    try {
      expect(container.textContent?.trim()).toBe('Example Project')
      expect(container.querySelector('.ui-logo__icon')).toBeNull()
    } finally {
      app.unmount()
    }
  })

  it('renders a supplied icon as decorative content', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiLogo,
          { name: 'Example Project' },
          {
            icon: () => h('span', { class: 'custom-icon' }),
          },
        ),
    })

    app.mount(container)

    try {
      expect(container.textContent?.trim()).toBe('Example Project')
      expect(
        container.querySelector('.ui-logo__icon[aria-hidden="true"] .custom-icon'),
      ).not.toBeNull()
    } finally {
      app.unmount()
    }
  })
})
