import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiHeading from '../../src/atoms/heading/UiHeading.vue'

describe('UiHeading', () => {
  it.each([1, 2, 3, 4, 5, 6] as const)('renders a native h%i element', (level) => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiHeading, { level }, () => 'Heading'),
    })

    app.mount(container)

    try {
      expect(container.firstElementChild?.tagName).toBe(`H${level}`)
      expect(container.firstElementChild?.textContent).toBe('Heading')
    } finally {
      app.unmount()
    }
  })

  it('supports display typography without changing the heading level', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiHeading, { level: 2, variant: 'display' }, () => 'Heading'),
    })

    app.mount(container)

    try {
      const heading = container.querySelector('h2')

      expect(heading?.classList.contains('ui-heading--display')).toBe(true)
      expect(heading?.textContent).toBe('Heading')
    } finally {
      app.unmount()
    }
  })
})
