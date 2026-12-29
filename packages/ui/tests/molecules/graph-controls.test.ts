import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiGraphControls from '../../src/molecules/graph-controls/UiGraphControls.vue'
import type { UiGraphControlsProps } from '../../src/molecules/graph-controls/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountControls(overrides: Partial<UiGraphControlsProps> = {}) {
  const props = ref<UiGraphControlsProps>({
    scale: 1,
    minScale: 0.1,
    maxScale: 4,
    ...overrides,
  })

  const onZoomIn = vi.fn()
  const onZoomOut = vi.fn()
  const onUpdateExpanded = vi.fn()

  const container = document.createElement('div')
  const app = createApp({
    render: () =>
      h(UiGraphControls, {
        ...props.value,
        onZoomIn,
        onZoomOut,
        'onUpdate:expanded': onUpdateExpanded,
      }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  function getButton(label: string): HTMLButtonElement {
    const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)

    if (!button) {
      throw new Error(`Graph control was not rendered: ${label}`)
    }

    return button
  }

  return {
    container,
    props,
    onZoomIn,
    onZoomOut,
    onUpdateExpanded,
    getButton,
    zoomIn: getButton('Zoom in'),
    zoomOut: getButton('Zoom out'),
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiGraphControls', () => {
  it('renders an accessible group of graph controls', () => {
    const { container, zoomIn, zoomOut } = mountControls()

    const group = container.querySelector('[role="group"][aria-label="Graph controls"]')

    expect(group).not.toBeNull()
    expect(group?.querySelectorAll('button')).toHaveLength(2)

    for (const button of [zoomIn, zoomOut]) {
      expect(button.type).toBe('button')
      expect(button.disabled).toBe(false)
      expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('displays the current scale as an accessible percentage', () => {
    const { container } = mountControls({ scale: 1.25 })

    const scale = container.querySelector('[aria-live="polite"]')

    expect(scale?.textContent?.trim()).toBe('125%')
    expect(scale?.getAttribute('aria-atomic')).toBe('true')
  })

  it('rounds fractional percentages for display', () => {
    const { container } = mountControls({ scale: 0.6666 })

    expect(container.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('67%')
  })

  it('emits zoom-in without modifying the controlled scale', () => {
    const { zoomIn, onZoomIn, props, container } = mountControls()

    zoomIn.click()

    expect(onZoomIn).toHaveBeenCalledTimes(1)
    expect(onZoomIn).toHaveBeenCalledWith()
    expect(props.value.scale).toBe(1)

    expect(container.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('100%')
  })

  it('emits zoom-out when the corresponding control is activated', () => {
    const { zoomOut, onZoomOut } = mountControls()

    zoomOut.click()

    expect(onZoomOut).toHaveBeenCalledTimes(1)
    expect(onZoomOut).toHaveBeenCalledWith()
  })

  it('supports controlled graph expansion', async () => {
    const { props, getButton, onUpdateExpanded } = mountControls({
      expandable: true,
    })

    const expand = getButton('Expand graph')

    expect(expand.getAttribute('aria-expanded')).toBe('false')
    expand.click()

    expect(onUpdateExpanded).toHaveBeenCalledWith(true)

    props.value = { ...props.value, expanded: true }
    await nextTick()

    const collapse = getButton('Collapse graph')

    expect(collapse.getAttribute('aria-expanded')).toBe('true')
    collapse.click()

    expect(onUpdateExpanded).toHaveBeenLastCalledWith(false)
  })

  it('disables zoom-out at the minimum scale', () => {
    const { zoomOut, zoomIn, onZoomOut } = mountControls({
      scale: 0.1,
    })

    expect(zoomOut.disabled).toBe(true)
    expect(zoomIn.disabled).toBe(false)

    zoomOut.click()

    expect(onZoomOut).not.toHaveBeenCalled()
  })

  it('disables zoom-in at the maximum scale', () => {
    const { zoomOut, zoomIn, onZoomIn } = mountControls({
      scale: 4,
    })

    expect(zoomIn.disabled).toBe(true)
    expect(zoomOut.disabled).toBe(false)

    zoomIn.click()

    expect(onZoomIn).not.toHaveBeenCalled()
  })

  it('respects consumer-provided zoom limits', () => {
    const { zoomOut, zoomIn } = mountControls({
      scale: 0.5,
      minScale: 0.5,
      maxScale: 2,
    })

    expect(zoomOut.disabled).toBe(true)
    expect(zoomIn.disabled).toBe(false)
  })

  it('disables every control when disabled', () => {
    const { zoomIn, zoomOut, getButton, onZoomIn, onZoomOut, onUpdateExpanded } = mountControls({
      disabled: true,
      expandable: true,
    })

    for (const button of [zoomIn, zoomOut, getButton('Expand graph')]) {
      expect(button.disabled).toBe(true)
      button.click()
    }

    expect(onZoomIn).not.toHaveBeenCalled()
    expect(onZoomOut).not.toHaveBeenCalled()
    expect(onUpdateExpanded).not.toHaveBeenCalled()
  })

  it('reacts to controlled scale updates', async () => {
    const { props, container, zoomIn, zoomOut } = mountControls()

    props.value = { ...props.value, scale: 4 }

    await nextTick()

    expect(zoomIn.disabled).toBe(true)
    expect(zoomOut.disabled).toBe(false)

    expect(container.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('400%')

    props.value = { ...props.value, scale: 0.1 }

    await nextTick()

    expect(zoomIn.disabled).toBe(false)
    expect(zoomOut.disabled).toBe(true)

    expect(container.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('10%')
  })

  it('reacts to disabled state updates', async () => {
    const { props, zoomIn, zoomOut } = mountControls()

    props.value = { ...props.value, disabled: true }

    await nextTick()

    expect(zoomIn.disabled).toBe(true)
    expect(zoomOut.disabled).toBe(true)

    props.value = { ...props.value, disabled: false }

    await nextTick()

    expect(zoomIn.disabled).toBe(false)
    expect(zoomOut.disabled).toBe(false)
  })
})
