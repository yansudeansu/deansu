import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App as VueApplication } from 'vue'
import { UiTooltip, type UiTooltipProps } from '../../src/index.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountTooltip(props: Partial<UiTooltipProps> = {}, additionalTrigger = false) {
  const container = document.createElement('div')

  const app = createApp({
    render: () =>
      h(
        UiTooltip,
        {
          text: 'Follow system theme',
          ...props,
        },
        {
          default: ({ descriptionId }: { descriptionId: string | undefined }) => [
            h(
              'button',
              {
                type: 'button',
                'aria-describedby': descriptionId,
              },
              'System',
            ),
            additionalTrigger
              ? h(
                  'button',
                  {
                    type: 'button',
                    'aria-describedby': descriptionId,
                  },
                  'Additional trigger',
                )
              : null,
          ],
        },
      ),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const root = container.querySelector<HTMLElement>('.ui-tooltip')
  const trigger = container.querySelector<HTMLButtonElement>('button')
  const tooltip = container.querySelector<HTMLElement>('[role="tooltip"]')

  if (!root || !trigger || !tooltip) {
    throw new Error('Tooltip was not rendered.')
  }

  return { app, container, root, trigger, tooltip }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  vi.useRealTimers()
})

describe('UiTooltip', () => {
  it('dismisses a focused tooltip on pointer activation and allows subsequent hovering', async () => {
    const { root, trigger, tooltip } = mountTooltip()

    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')

    trigger.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerType: 'mouse',
      }),
    )

    await nextTick()

    expect(tooltip.style.display).toBe('none')
    expect(document.activeElement).toBe(trigger)

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).toBe('none')

    root.dispatchEvent(new Event('pointerleave'))
    root.dispatchEvent(new Event('pointerenter'))

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it('cancels a pending tooltip when the trigger is activated', async () => {
    const { root, trigger, tooltip } = mountTooltip()

    root.dispatchEvent(new Event('pointerenter'))

    vi.advanceTimersByTime(200)

    trigger.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerType: 'mouse',
      }),
    )

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).toBe('none')

    root.dispatchEvent(new Event('pointerleave'))
    root.dispatchEvent(new Event('pointerenter'))

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it('dismisses the tooltip on click without removing keyboard focus', async () => {
    const { trigger, tooltip } = mountTooltip()

    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')

    trigger.click()
    await nextTick()

    expect(tooltip.style.display).toBe('none')
    expect(document.activeElement).toBe(trigger)

    trigger.blur()
    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it.each(['left', 'right'] as const)('supports %s placement', (placement) => {
    const { root, tooltip } = mountTooltip({ placement })

    expect(root.classList.contains(`ui-tooltip--${placement}`)).toBe(true)
    expect(tooltip.classList.contains(`ui-tooltip__popup--${placement}`)).toBe(true)
  })

  it.each(['start', 'center', 'end'] as const)('supports %s alignment', (alignment) => {
    const { tooltip } = mountTooltip({ alignment })

    expect(tooltip.classList.contains(`ui-tooltip__popup--${alignment}`)).toBe(true)
  })

  it('associates the tooltip with its trigger without introducing another tab stop', () => {
    const { trigger, tooltip, root } = mountTooltip()

    expect(tooltip.textContent).toBe('Follow system theme')
    expect(trigger.getAttribute('aria-describedby')).toBe(tooltip.id)
    expect(tooltip.id).not.toBe('')
    expect(root.hasAttribute('tabindex')).toBe(false)
    expect(tooltip.hasAttribute('tabindex')).toBe(false)
    expect(tooltip.style.display).toBe('none')
  })

  it('opens after the hover delay', async () => {
    const { root, tooltip } = mountTooltip()

    root.dispatchEvent(new Event('pointerenter'))

    vi.advanceTimersByTime(399)
    await nextTick()

    expect(tooltip.style.display).toBe('none')

    vi.advanceTimersByTime(1)
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it('cancels a pending tooltip when the pointer leaves', async () => {
    const { root, tooltip } = mountTooltip()

    root.dispatchEvent(new Event('pointerenter'))
    root.dispatchEvent(new Event('pointerleave'))

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).toBe('none')
  })

  it('closes an open tooltip when the pointer leaves', async () => {
    const { root, tooltip } = mountTooltip({ openDelay: 0 })

    root.dispatchEvent(new Event('pointerenter'))
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')

    root.dispatchEvent(new Event('pointerleave'))
    await nextTick()

    expect(tooltip.style.display).toBe('none')
  })

  it('does not open from touch pointer interaction', async () => {
    const { root, tooltip } = mountTooltip()

    root.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'touch',
      }),
    )

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).toBe('none')

    root.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
      }),
    )

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it('opens immediately on focus and closes when focus leaves', async () => {
    const { trigger, tooltip } = mountTooltip()

    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
    expect(document.activeElement).toBe(trigger)

    trigger.blur()
    await nextTick()

    expect(tooltip.style.display).toBe('none')
  })

  it('ignores keyboard events other than Escape', async () => {
    const { trigger, tooltip } = mountTooltip()

    trigger.focus()
    await nextTick()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
    expect(document.activeElement).toBe(trigger)
  })

  it('dismisses the tooltip with Escape without removing focus', async () => {
    const { trigger, tooltip } = mountTooltip()

    trigger.focus()
    await nextTick()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()

    expect(tooltip.style.display).toBe('none')
    expect(document.activeElement).toBe(trigger)

    trigger.blur()
    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it('dismisses a pending tooltip until the pointer leaves and enters again', async () => {
    const { root, tooltip } = mountTooltip()

    root.dispatchEvent(new Event('pointerenter'))

    vi.advanceTimersByTime(200)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).toBe('none')

    root.dispatchEvent(new Event('pointerleave'))
    root.dispatchEvent(new Event('pointerenter'))

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
  })

  it('preserves dismissal while focus moves within the same trigger region', async () => {
    const { container, trigger, tooltip } = mountTooltip({}, true)
    const additional = container.querySelectorAll<HTMLButtonElement>('button')[1]
    const outside = document.createElement('button')

    if (!additional) {
      throw new Error('Additional tooltip trigger was not rendered.')
    }

    container.append(outside)

    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()

    expect(tooltip.style.display).toBe('none')

    additional.focus()
    await nextTick()

    expect(document.activeElement).toBe(additional)
    expect(tooltip.style.display).toBe('none')

    outside.focus()
    await nextTick()

    additional.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')

    outside.focus()
    await nextTick()

    expect(document.activeElement).toBe(outside)
    expect(tooltip.style.display).toBe('none')
  })

  it('remains open while hovered after focus leaves', async () => {
    const { root, trigger, tooltip } = mountTooltip()

    trigger.focus()
    root.dispatchEvent(new Event('pointerenter'))
    trigger.blur()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')

    root.dispatchEvent(new Event('pointerleave'))
    await nextTick()

    expect(tooltip.style.display).toBe('none')
  })

  it.each(['top', 'bottom'] as const)('supports %s placement', (placement) => {
    const { tooltip } = mountTooltip({ placement })

    expect(tooltip.classList.contains(`ui-tooltip__popup--${placement}`)).toBe(true)
  })

  it('does not open when disabled', async () => {
    const { root, trigger, tooltip } = mountTooltip({ disabled: true })

    root.dispatchEvent(new Event('pointerenter'))
    trigger.focus()

    vi.advanceTimersByTime(400)
    await nextTick()

    expect(tooltip.style.display).toBe('none')
    expect(trigger.hasAttribute('aria-describedby')).toBe(false)
  })

  it('supports decorative tooltips without duplicating accessible descriptions', async () => {
    const { trigger, tooltip } = mountTooltip({ decorative: true })

    trigger.focus()
    await nextTick()

    expect(tooltip.style.display).not.toBe('none')
    expect(tooltip.getAttribute('aria-hidden')).toBe('true')
    expect(trigger.hasAttribute('aria-describedby')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })
})
