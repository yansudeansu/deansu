import { describe, expect, it } from 'vitest'
import { createApp } from 'vue'
import UiFeatureGrid from '../../src/organisms/feature-grid/UiFeatureGrid.vue'

describe('UiFeatureGrid', () => {
  it('renders features with an accessible heading hierarchy', () => {
    const container = document.createElement('div')
    const app = createApp(UiFeatureGrid, {
      title: 'Features',
      features: [
        { title: 'First feature', description: 'First description.' },
        { title: 'Second feature', description: 'Second description.' },
      ],
    })

    app.mount(container)

    try {
      const section = container.querySelector('section')
      const heading = container.querySelector('h2')
      const features = Array.from(container.querySelectorAll('li'))

      expect(heading?.textContent?.trim()).toBe('Features')
      expect(section?.getAttribute('aria-labelledby')).toBe(heading?.id)
      expect(features).toHaveLength(2)
      expect(features.map((feature) => feature.querySelector('h3')?.textContent?.trim())).toEqual([
        'First feature',
        'Second feature',
      ])
      expect(features.map((feature) => feature.querySelector('p')?.textContent?.trim())).toEqual([
        'First description.',
        'Second description.',
      ])
    } finally {
      app.unmount()
    }
  })
})
