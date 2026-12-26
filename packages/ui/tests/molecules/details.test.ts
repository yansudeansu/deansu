import { expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { UiDetails } from '../../src/index.js'

it('renders independent disclosures with optional metadata', () => {
  const root = document.createElement('div')

  const app = createApp({
    render: () =>
      h('div', [
        h(
          UiDetails,
          { summary: 'Fallback' },
          {
            summary: () => h('code', 'color'),
            meta: () => '2 declarations',
            default: () => 'Inherited from body',
          },
        ),
        h(
          UiDetails,
          { open: true, summary: 'Access', name: 'settings' },
          {
            default: () => 'Additional information',
          },
        ),
      ]),
  })

  app.mount(root)

  try {
    const [first, second] = root.querySelectorAll('details')

    expect(first?.querySelector('summary code')?.textContent).toBe('color')
    expect(first?.querySelector('summary')?.textContent).toContain('2 declarations')
    expect(first?.textContent).toContain('Inherited from body')
    expect(second?.querySelector('.ui-details__meta')).toBeNull()

    expect(first?.open).toBe(false)

    first?.querySelector('summary')?.click()

    expect(first?.open).toBe(true)

    first?.querySelector('summary')?.click()

    expect(first?.open).toBe(false)
    expect(second?.open).toBe(true)
    expect(first?.textContent).not.toContain('Fallback')
    expect(second?.querySelector('summary')?.textContent?.trim()).toBe('Access')
    expect(second?.getAttribute('name')).toBe('settings')
  } finally {
    app.unmount()
  }
})
