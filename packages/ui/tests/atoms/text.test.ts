import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiText from '../../src/atoms/text/UiText.vue'

describe('UiText', () => {
  it('renders a paragraph with body typography by default', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiText, null, () => 'Text content'),
    })

    app.mount(container)

    try {
      const text = container.querySelector('p')

      expect(text?.textContent).toBe('Text content')
      expect(text?.classList.contains('ui-text--body')).toBe(true)
      expect(text?.classList.contains('ui-text--default')).toBe(true)
    } finally {
      app.unmount()
    }
  })

  it('supports inline text with a typography variant and color tone', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiText, { as: 'span', variant: 'code', tone: 'muted' }, () => 'v0.1.0'),
    })

    app.mount(container)

    try {
      const text = container.querySelector('span')

      expect(text?.textContent).toBe('v0.1.0')
      expect(text?.classList.contains('ui-text--code')).toBe(true)
      expect(text?.classList.contains('ui-text--muted')).toBe(true)
    } finally {
      app.unmount()
    }
  })

  it('supports inherited typography for inline content', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => h(UiText, { as: 'span', variant: 'inherit' }, () => 'Inherited content'),
    })

    app.mount(container)

    try {
      const text = container.querySelector('span')

      expect(text?.textContent).toBe('Inherited content')
      expect(text?.classList.contains('ui-text--inherit')).toBe(true)
      expect(text?.classList.contains('ui-text--body')).toBe(false)
      expect(text?.classList.contains('ui-text--default')).toBe(true)
    } finally {
      app.unmount()
    }
  })
})
