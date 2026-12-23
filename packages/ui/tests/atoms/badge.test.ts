import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiBadge from '../../src/atoms/badge/UiBadge.vue'

describe('UiBadge', () => {
  it('renders a neutral non-interactive badge by default', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiBadge, null, () => 'Package'),
    })

    app.mount(container)

    try {
      const badge = container.querySelector('span')

      expect(badge?.textContent).toBe('Package')
      expect(badge?.classList.contains('ui-badge--neutral')).toBe(true)
      expect(badge?.hasAttribute('tabindex')).toBe(false)
    } finally {
      app.unmount()
    }
  })

  it.each(['primary', 'secondary', 'success', 'info', 'warning', 'error'] as const)(
    'supports the %s variant',
    (variant) => {
      const container = document.createElement('div')
      const app = createApp({
        render: () => h(UiBadge, { variant }, () => 'Status'),
      })

      app.mount(container)

      try {
        expect(container.querySelector('span')?.classList.contains(`ui-badge--${variant}`)).toBe(
          true,
        )
      } finally {
        app.unmount()
      }
    },
  )

  it('supports monospace typography', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiBadge, { monospace: true }, () => '@deansu/core'),
    })

    app.mount(container)

    try {
      const badge = container.querySelector('span')

      expect(badge?.textContent).toBe('@deansu/core')
      expect(badge?.classList.contains('ui-badge--monospace')).toBe(true)
    } finally {
      app.unmount()
    }
  })
})
