import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { UiCollapsible, UiText } from '../../src/index.js'

describe('UiCollapsible', () => {
  it('renders a closed disclosure with a default summary', () => {
    const container = document.createElement('div')
    const app = createApp(UiCollapsible)

    app.mount(container)

    try {
      const details = container.querySelector('details')

      expect(details?.open).toBe(false)
      expect(details?.querySelector('summary')?.textContent?.trim()).toBe('Details')
      expect(details?.classList.contains('ui-collapsible--default')).toBe(true)
      expect(details?.classList.contains('ui-collapsible--indicator-start')).toBe(true)
      expect(details?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(details?.querySelector('.ui-collapsible__meta')).toBeNull()
    } finally {
      app.unmount()
    }
  })

  it('supports custom summary, metadata and content slots', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiCollapsible,
          {
            open: true,
            name: 'settings',
            variant: 'compact',
            indicatorPosition: 'end',
          },
          {
            summary: () => 'Project access',
            meta: () => '3 members',
            default: () => h(UiText, null, () => 'Project permissions'),
          },
        ),
    })

    app.mount(container)

    try {
      const details = container.querySelector('details')

      expect(details?.open).toBe(true)
      expect(details?.getAttribute('name')).toBe('settings')
      expect(details?.classList.contains('ui-collapsible--compact')).toBe(true)
      expect(details?.classList.contains('ui-collapsible--indicator-end')).toBe(true)
      expect(details?.querySelector('.ui-collapsible__label')?.textContent).toBe('Project access')
      expect(details?.querySelector('.ui-collapsible__meta')?.textContent).toBe('3 members')
      expect(details?.querySelector('.ui-collapsible__body')?.textContent).toBe(
        'Project permissions',
      )
    } finally {
      app.unmount()
    }
  })

  it('allows independent uncontrolled expansion', async () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () => [
        h(UiCollapsible, { summary: 'First' }),
        h(UiCollapsible, { summary: 'Second' }),
      ],
    })

    app.mount(container)

    try {
      const [first, second] = container.querySelectorAll('details')

      first?.querySelector('summary')?.click()
      second?.querySelector('summary')?.click()

      await vi.waitFor(() => {
        expect(first?.open).toBe(true)
        expect(second?.open).toBe(true)
        expect(first?.querySelector('svg path')?.getAttribute('d')).toBe('m6 9 6 6 6-6')
      })

      first?.querySelector('summary')?.click()

      await vi.waitFor(() => {
        expect(first?.open).toBe(false)
        expect(second?.open).toBe(true)
        expect(first?.querySelector('svg path')?.getAttribute('d')).toBe('m9 18 6-6-6-6')
      })
    } finally {
      app.unmount()
    }
  })

  it('synchronizes controlled expansion with its parent', async () => {
    const container = document.createElement('div')
    const open = ref(false)
    const update = vi.fn((value: boolean) => {
      open.value = value
    })

    const app = createApp({
      render: () =>
        h(UiCollapsible, {
          open: open.value,
          'onUpdate:open': update,
        }),
    })

    app.mount(container)

    try {
      const details = container.querySelector('details')

      details?.querySelector('summary')?.click()

      await vi.waitFor(() => {
        expect(update).toHaveBeenCalledWith(true)
        expect(open.value).toBe(true)
        expect(details?.open).toBe(true)
      })

      open.value = false
      await nextTick()

      expect(details?.open).toBe(false)

      details?.querySelector('summary')?.click()

      await vi.waitFor(() => {
        expect(open.value).toBe(true)
        expect(details?.open).toBe(true)
      })
    } finally {
      app.unmount()
    }
  })
})
