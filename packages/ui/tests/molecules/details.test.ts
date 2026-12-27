import { expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { UiDetails } from '../../src/index.js'

it('renders independent disclosures with optional metadata', async () => {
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

    expect(first?.classList.contains('ui-details')).toBe(true)
    expect(first?.classList.contains('ui-collapsible')).toBe(true)
    expect(first?.querySelector('summary code')?.textContent).toBe('color')
    expect(first?.querySelector('.ui-collapsible__meta')?.textContent).toBe('2 declarations')
    expect(first?.textContent).toContain('Inherited from body')
    expect(second?.querySelector('.ui-collapsible__meta')).toBeNull()

    expect(first?.open).toBe(false)

    first?.querySelector('summary')?.click()

    await vi.waitFor(() => {
      expect(first?.open).toBe(true)
      expect(first?.querySelector('svg path')?.getAttribute('d')).toBe('m6 9 6 6 6-6')
    })

    first?.querySelector('summary')?.click()

    await vi.waitFor(() => {
      expect(first?.open).toBe(false)
      expect(first?.querySelector('svg path')?.getAttribute('d')).toBe('m9 18 6-6-6-6')
    })

    expect(second?.open).toBe(true)
    expect(first?.textContent).not.toContain('Fallback')
    expect(second?.querySelector('summary')?.textContent?.trim()).toBe('Access')
    expect(second?.getAttribute('name')).toBe('settings')
  } finally {
    app.unmount()
  }
})

it('forwards controlled state changes', async () => {
  const root = document.createElement('div')
  const open = ref(false)

  const update = vi.fn((value: boolean) => {
    open.value = value
  })

  const app = createApp({
    render: () =>
      h(
        UiDetails,
        {
          open: open.value,
          'onUpdate:open': update,
        },
        {
          default: () => 'Additional information',
        },
      ),
  })

  app.mount(root)

  try {
    const details = root.querySelector('details')
    const summary = root.querySelector('summary')

    expect(summary?.textContent?.trim()).toBe('Details')
    expect(details?.open).toBe(false)

    summary?.click()

    await vi.waitFor(() => {
      expect(update).toHaveBeenCalledExactlyOnceWith(true)
      expect(open.value).toBe(true)
      expect(details?.open).toBe(true)
    })

    open.value = false
    await nextTick()

    expect(details?.open).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
  } finally {
    app.unmount()
  }
})
