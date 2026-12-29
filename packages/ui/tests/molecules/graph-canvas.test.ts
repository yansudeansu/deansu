import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiGraphCanvas from '../../src/molecules/graph-canvas/UiGraphCanvas.vue'
import type { UiGraphCanvasProps } from '../../src/molecules/graph-canvas/types.js'
import { createGraphLayout, defaultGraphLayoutOptions } from '../../src/graph/layout.js'
import type { UiGraphEdge, UiGraphNode } from '../../src/graph/types.js'

const nodes: readonly UiGraphNode[] = [
  {
    id: 'definition',
    label: '.button',
    description: 'Class definition',
    tone: 'success',
    group: 'definitions',
  },
  {
    id: 'reference',
    label: '.button',
    description: 'Class reference',
    tone: 'information',
    group: 'references',
  },
  {
    id: 'conflict',
    label: 'A very long declaration label that exceeds the display limit',
    tone: 'warning',
    group: 'definitions',
  },
]

const edges: readonly UiGraphEdge[] = [
  {
    id: 'relationship',
    source: 'reference',
    target: 'definition',
    label: 'References',
    directed: true,
  },
  {
    id: 'conflict',
    source: 'definition',
    target: 'conflict',
    label: 'Potential conflict',
    tone: 'warning',
    directed: false,
    dashed: true,
  },
]

const layout = createGraphLayout(nodes, edges)

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const observe = vi.fn()
const disconnect = vi.fn()
const setPointerCapture = vi.fn()
const releasePointerCapture = vi.fn()
const hasPointerCapture = vi.fn()

let bounds: DOMRect
let resizeCallback: (() => void) | undefined

function mountCanvas(overrides: Partial<UiGraphCanvasProps> = {}) {
  const props = ref<UiGraphCanvasProps>({
    layout,
    viewport: { x: 0, y: 0, scale: 1 },
    modelValue: null,
    label: 'Style dependency graph',
    ...overrides,
  })

  const onSelect = vi.fn()
  const onPan = vi.fn()
  const onZoom = vi.fn()
  const onResize = vi.fn()

  const container = document.createElement('div')
  const app = createApp({
    render: () =>
      h(UiGraphCanvas, {
        ...props.value,
        'onUpdate:modelValue': onSelect,
        onPan,
        onZoom,
        onResize,
      }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const element = container.querySelector<HTMLDivElement>('.ui-graph-canvas')

  if (!element) {
    throw new Error('Graph canvas was not rendered')
  }

  const canvas = element

  function getNode(label: string): HTMLButtonElement {
    const node = Array.from(
      canvas.querySelectorAll<HTMLButtonElement>('button[data-node-id]'),
    ).find((element) => element.getAttribute('aria-label') === label)

    if (!node) {
      throw new Error(`Graph node was not rendered: ${label}`)
    }

    return node
  }

  function unmount(): void {
    const index = mountedApplications.findIndex((entry) => entry.app === app)

    if (index !== -1) {
      mountedApplications.splice(index, 1)
      app.unmount()
      container.remove()
    }
  }

  return {
    props,
    canvas,
    getNode,
    onSelect,
    onPan,
    onZoom,
    onResize,
    unmount,
  }
}

function click(target: Element): void {
  target.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    }),
  )
}

function pointer(target: Element, type: string, overrides: PointerEventInit = {}): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    button: 0,
    clientX: 100,
    clientY: 100,
    ...overrides,
  })

  target.dispatchEvent(event)

  return event
}

function key(target: Element, value: string, overrides: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: value,
    ...overrides,
  })

  target.dispatchEvent(event)

  return event
}

function wheel(target: Element, overrides: WheelEventInit = {}): WheelEvent {
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    deltaY: -100,
    clientX: 150,
    clientY: 120,
    ...overrides,
  })

  target.dispatchEvent(event)

  return event
}

beforeEach(() => {
  bounds = new DOMRect(50, 20, 640, 480)
  resizeCallback = undefined

  observe.mockReset()
  disconnect.mockReset()
  setPointerCapture.mockReset()
  releasePointerCapture.mockReset()
  hasPointerCapture.mockReset()
  hasPointerCapture.mockReturnValue(true)

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => bounds)

  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: () => void) {}

      observe(element: Element): void {
        observe(element)

        if (element.classList.contains('ui-graph-canvas')) {
          resizeCallback = this.callback
        }
      }

      disconnect = disconnect
    },
  )

  vi.stubGlobal(
    'PointerEvent',
    class extends MouseEvent {
      readonly pointerId: number
      readonly pointerType: string
      readonly isPrimary: boolean

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init)

        this.pointerId = init.pointerId ?? 0
        this.pointerType = init.pointerType ?? ''
        this.isPrimary = init.isPrimary ?? false
      }
    },
  )
})

const pointerCaptureDescriptors = new Map<string, PropertyDescriptor | undefined>()

beforeEach(() => {
  for (const [name, implementation] of [
    ['setPointerCapture', setPointerCapture],
    ['releasePointerCapture', releasePointerCapture],
    ['hasPointerCapture', hasPointerCapture],
  ] as const) {
    pointerCaptureDescriptors.set(
      name,
      Object.getOwnPropertyDescriptor(HTMLElement.prototype, name),
    )

    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      writable: true,
      value: implementation,
    })
  }
})

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  for (const [name, descriptor] of pointerCaptureDescriptors) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, name, descriptor)
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, name)
    }
  }

  pointerCaptureDescriptors.clear()

  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('UiGraphCanvas', () => {
  it('renders an accessible graph group', () => {
    const { canvas } = mountCanvas()

    expect(canvas.getAttribute('role')).toBe('group')
    expect(canvas.getAttribute('aria-label')).toBe('Style dependency graph')
    expect(canvas.getAttribute('tabindex')).toBe('0')
    expect(canvas.getAttribute('aria-disabled')).toBe('false')
  })

  it('renders every node with its accessible description', () => {
    const { canvas, getNode } = mountCanvas()

    expect(canvas.querySelectorAll('button[data-node-id]')).toHaveLength(3)

    const definition = getNode('.button Class definition')

    expect(definition.getAttribute('aria-pressed')).toBe('false')
    expect(definition.getAttribute('tabindex')).toBe('0')
    expect(definition.getAttribute('title')).toBe('.button Class definition')
  })

  it('renders semantic node tones', () => {
    const { getNode } = mountCanvas()

    expect(getNode('.button Class definition').classList.contains('ui-graph-node--success')).toBe(
      true,
    )

    expect(
      getNode('.button Class reference').classList.contains('ui-graph-node--information'),
    ).toBe(true)
  })

  it('preserves complete node text and accessible names', () => {
    const { getNode } = mountCanvas()
    const label = nodes[2]?.label ?? ''
    const node = getNode(label)

    const visibleLabel = node.querySelector('.ui-graph-node__label')

    expect(visibleLabel?.textContent?.trim()).toBe(label)
    expect(visibleLabel?.classList.contains('ui-text')).toBe(true)
    expect(node.getAttribute('aria-label')).toBe(label)
    expect(node.getAttribute('title')).toBe(label)
  })

  it('renders relationship paths and labels', () => {
    const { canvas } = mountCanvas()

    const paths = canvas.querySelectorAll('.ui-graph-canvas__edge-path')

    expect(paths).toHaveLength(2)

    for (const path of paths) {
      expect(path.getAttribute('d')).toMatch(/^M .+ C /)
    }

    expect(
      Array.from(canvas.querySelectorAll('.ui-graph-edge-label'), (element) =>
        element.textContent?.trim(),
      ),
    ).toEqual(['References', 'Potential conflict'])
  })

  it('distinguishes directed and undirected relationships', () => {
    const { canvas } = mountCanvas()

    const paths = canvas.querySelectorAll('.ui-graph-canvas__edge-path')

    const markerId = canvas.querySelector('marker')?.id

    expect(markerId).toBeTruthy()
    expect(paths[0]?.getAttribute('marker-end')).toBe(`url(#${markerId})`)
    expect(paths[1]?.hasAttribute('marker-end')).toBe(false)
    expect(paths[1]?.classList.contains('ui-graph-canvas__edge-path--dashed')).toBe(true)
  })

  it('uses independent marker identifiers within the same application', () => {
    const props: UiGraphCanvasProps = {
      layout,
      viewport: { x: 0, y: 0, scale: 1 },
      modelValue: null,
      label: 'Style dependency graph',
    }

    const container = document.createElement('div')
    const app = createApp({
      render: () => h('div', [h(UiGraphCanvas, props), h(UiGraphCanvas, props)]),
    })

    document.body.append(container)
    app.mount(container)

    mountedApplications.push({ app, container })

    const canvases = Array.from(container.querySelectorAll<HTMLDivElement>('.ui-graph-canvas'))

    expect(canvases).toHaveLength(2)

    const markerIds = canvases.map((canvas) => canvas.querySelector('marker')?.id)

    expect(markerIds.every(Boolean)).toBe(true)
    expect(new Set(markerIds).size).toBe(2)

    for (const canvas of canvases) {
      const markerId = canvas.querySelector('marker')?.id

      expect(canvas.querySelector('.ui-graph-canvas__edge-path')?.getAttribute('marker-end')).toBe(
        `url(#${markerId})`,
      )
    }
  })

  it('renders an empty layout without nodes or relationships', () => {
    const { canvas } = mountCanvas({
      layout: createGraphLayout([], []),
    })

    expect(canvas.querySelectorAll('button[data-node-id]')).toHaveLength(0)
    expect(canvas.querySelectorAll('.ui-graph-canvas__edge-path')).toHaveLength(0)
  })

  it('emits node selection without modifying controlled state', () => {
    const { props, getNode, onSelect } = mountCanvas()
    const node = getNode('.button Class definition')

    click(node)

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
    expect(props.value.modelValue).toBeNull()
    expect(node.getAttribute('aria-pressed')).toBe('false')
  })

  it('renders and updates controlled selection', async () => {
    const { props, canvas, getNode } = mountCanvas({
      modelValue: 'definition',
    })

    expect(getNode('.button Class definition').getAttribute('aria-pressed')).toBe('true')

    expect(canvas.querySelectorAll('.ui-graph-node--selected')).toHaveLength(1)

    props.value = { ...props.value, modelValue: 'reference' }

    await nextTick()

    expect(getNode('.button Class definition').getAttribute('aria-pressed')).toBe('false')

    expect(getNode('.button Class reference').getAttribute('aria-pressed')).toBe('true')

    props.value = { ...props.value, modelValue: null }

    await nextTick()

    expect(canvas.querySelectorAll('.ui-graph-node--selected')).toHaveLength(0)
  })

  it('clears selection when the background is clicked', () => {
    const { canvas, onSelect } = mountCanvas({
      modelValue: 'definition',
    })

    click(canvas)

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
  })

  it.each(['Enter', ' '])('selects a node using the %s key', (value) => {
    const { getNode, onSelect } = mountCanvas()

    const event = key(getNode('.button Class definition'), value)

    expect(event.defaultPrevented).toBe(true)
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
  })

  it('updates rendered nodes when the layout changes', async () => {
    const { canvas, props } = mountCanvas()

    props.value = {
      ...props.value,
      layout: createGraphLayout([], []),
    }

    await nextTick()

    expect(canvas.querySelectorAll('button[data-node-id]')).toHaveLength(0)
    expect(canvas.querySelectorAll('.ui-graph-canvas__edge-path')).toHaveLength(0)
  })

  it('captures the primary pointer when dragging the background', () => {
    const { canvas } = mountCanvas()

    pointer(canvas, 'pointerdown')

    expect(setPointerCapture).toHaveBeenCalledExactlyOnceWith(1)
    expect(document.activeElement).toBe(canvas)
  })

  it('ignores pointer movement below the drag threshold', () => {
    const { canvas, onPan, onSelect } = mountCanvas()

    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', { clientX: 102 })
    pointer(canvas, 'pointerup', { clientX: 102 })
    click(canvas)

    expect(onPan).not.toHaveBeenCalled()
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('emits incremental screen-space pan displacements', () => {
    const { canvas, onPan, props } = mountCanvas()

    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', {
      clientX: 110,
      clientY: 120,
    })
    pointer(canvas, 'pointermove', {
      clientX: 115,
      clientY: 115,
    })

    expect(onPan.mock.calls).toEqual([[{ x: 10, y: 20 }], [{ x: 5, y: -5 }]])

    expect(props.value.viewport).toEqual({
      x: 0,
      y: 0,
      scale: 1,
    })
  })

  it('suppresses the background click following a drag', () => {
    const { canvas, onSelect } = mountCanvas()

    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', { clientX: 120 })
    pointer(canvas, 'pointerup', { clientX: 120 })
    click(canvas)

    expect(onSelect).not.toHaveBeenCalled()
    expect(releasePointerCapture).toHaveBeenCalledExactlyOnceWith(1)

    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointerup')
    click(canvas)

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('does not start panning from a graph node', () => {
    const { canvas, getNode, onPan } = mountCanvas()

    pointer(getNode('.button Class definition'), 'pointerdown')
    pointer(canvas, 'pointermove', { clientX: 150 })

    expect(setPointerCapture).not.toHaveBeenCalled()
    expect(onPan).not.toHaveBeenCalled()
  })

  it('ignores non-primary pointers and secondary mouse buttons', () => {
    const { canvas, onPan } = mountCanvas()

    pointer(canvas, 'pointerdown', { isPrimary: false })
    pointer(canvas, 'pointerdown', { button: 2 })
    pointer(canvas, 'pointermove', { clientX: 150 })

    expect(setPointerCapture).not.toHaveBeenCalled()
    expect(onPan).not.toHaveBeenCalled()
  })

  it('ignores events from another pointer during a drag', () => {
    const { canvas, onPan } = mountCanvas()

    pointer(canvas, 'pointerdown')

    pointer(canvas, 'pointermove', {
      pointerId: 2,
      clientX: 150,
    })

    pointer(canvas, 'pointerup', { pointerId: 2 })

    expect(onPan).not.toHaveBeenCalled()
    expect(releasePointerCapture).not.toHaveBeenCalled()

    pointer(canvas, 'pointermove', { clientX: 110 })

    expect(onPan).toHaveBeenCalledExactlyOnceWith({ x: 10, y: 0 })
  })

  it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('ends dragging on %s', (type) => {
    const { canvas, onPan } = mountCanvas()

    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', { clientX: 120 })
    pointer(canvas, type)
    pointer(canvas, 'pointermove', { clientX: 150 })

    expect(onPan).toHaveBeenCalledTimes(1)
    expect(releasePointerCapture).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('does not release pointer capture that has already been lost', () => {
    const { canvas } = mountCanvas()

    pointer(canvas, 'pointerdown')

    hasPointerCapture.mockReturnValue(false)

    pointer(canvas, 'lostpointercapture')

    expect(releasePointerCapture).not.toHaveBeenCalled()
  })

  it('allows ordinary wheel scrolling', () => {
    const { canvas, onZoom } = mountCanvas()

    const event = wheel(canvas)

    expect(event.defaultPrevented).toBe(false)
    expect(onZoom).not.toHaveBeenCalled()
  })

  it.each([{ ctrlKey: true }, { metaKey: true }])(
    'emits cursor-centered zoom with modifier keys',
    (modifiers) => {
      const { canvas, onZoom } = mountCanvas()

      const event = wheel(canvas, modifiers)

      expect(event.defaultPrevented).toBe(true)
      expect(onZoom).toHaveBeenCalledExactlyOnceWith(Math.exp(0.2), { x: 100, y: 100 })
    },
  )

  it('emits a zoom-out factor for positive wheel movement', () => {
    const { canvas, onZoom } = mountCanvas()

    wheel(canvas, { ctrlKey: true, deltaY: 100 })

    expect(onZoom).toHaveBeenCalledExactlyOnceWith(Math.exp(-0.2), { x: 100, y: 100 })
  })

  it.each([
    { deltaMode: 1, deltaY: -2, exponent: 0.064 },
    { deltaMode: 2, deltaY: -1, exponent: 0.96 },
    { deltaMode: 0, deltaY: -10000, exponent: 1 },
    { deltaMode: 0, deltaY: 10000, exponent: -1 },
  ])('normalizes and limits wheel distances', (input) => {
    const { canvas, onZoom } = mountCanvas()

    wheel(canvas, {
      ctrlKey: true,
      deltaMode: input.deltaMode,
      deltaY: input.deltaY,
    })

    expect(onZoom).toHaveBeenCalledTimes(1)
    expect(onZoom.mock.calls[0]?.[0]).toBeCloseTo(Math.exp(input.exponent))
  })

  it('ignores zero-distance wheel events', () => {
    const { canvas, onZoom } = mountCanvas()

    const event = wheel(canvas, {
      ctrlKey: true,
      deltaY: 0,
    })

    expect(event.defaultPrevented).toBe(false)
    expect(onZoom).not.toHaveBeenCalled()
  })

  it.each([
    ['ArrowLeft', { x: 40, y: 0 }],
    ['ArrowRight', { x: -40, y: 0 }],
    ['ArrowUp', { x: 0, y: 40 }],
    ['ArrowDown', { x: 0, y: -40 }],
  ] as const)('pans the canvas using %s', (value, delta) => {
    const { canvas, onPan } = mountCanvas()

    const event = key(canvas, value)

    expect(event.defaultPrevented).toBe(true)
    expect(onPan).toHaveBeenCalledExactlyOnceWith(delta)
  })

  it('ignores unrelated keys and modified arrow keys', () => {
    const { canvas, onPan } = mountCanvas()

    expect(key(canvas, 'Tab').defaultPrevented).toBe(false)

    for (const modifiers of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(key(canvas, 'ArrowLeft', modifiers).defaultPrevented).toBe(false)
    }

    expect(onPan).not.toHaveBeenCalled()
  })

  it('does not pan when an arrow key originates from a node', () => {
    const { getNode, onPan } = mountCanvas()

    key(getNode('.button Class definition'), 'ArrowLeft')

    expect(onPan).not.toHaveBeenCalled()
  })

  it('measures the initial canvas dimensions', () => {
    const { canvas, onResize } = mountCanvas()

    expect(onResize).toHaveBeenCalledExactlyOnceWith({
      width: 640,
      height: 480,
    })

    expect(observe).toHaveBeenCalledTimes(1 + edges.length)
    expect(observe).toHaveBeenCalledWith(canvas)

    for (const label of canvas.querySelectorAll('.ui-graph-edge-label')) {
      expect(observe).toHaveBeenCalledWith(label)
    }
  })

  it('reports updated canvas dimensions', () => {
    const { onResize } = mountCanvas()

    bounds = new DOMRect(50, 20, 800, 600)

    resizeCallback?.()

    expect(onResize).toHaveBeenLastCalledWith({
      width: 800,
      height: 600,
    })
  })

  it('measures the canvas without ResizeObserver support', () => {
    vi.stubGlobal('ResizeObserver', undefined)

    const { onResize } = mountCanvas()

    expect(onResize).toHaveBeenCalledExactlyOnceWith({
      width: 640,
      height: 480,
    })

    expect(observe).not.toHaveBeenCalled()
  })

  it('prevents interactions when disabled', () => {
    const { canvas, getNode, onSelect, onPan, onZoom } = mountCanvas({ disabled: true })

    const node = getNode('.button Class definition')

    expect(canvas.getAttribute('tabindex')).toBe('-1')
    expect(node.getAttribute('tabindex')).toBe('-1')
    expect(node.getAttribute('aria-disabled')).toBe('true')

    click(node)
    click(canvas)
    key(node, 'Enter')
    key(canvas, 'ArrowLeft')
    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', { clientX: 150 })

    const event = wheel(canvas, { ctrlKey: true })

    expect(event.defaultPrevented).toBe(false)
    expect(onSelect).not.toHaveBeenCalled()
    expect(onPan).not.toHaveBeenCalled()
    expect(onZoom).not.toHaveBeenCalled()
    expect(setPointerCapture).not.toHaveBeenCalled()
  })

  it('ends an active drag when disabled', async () => {
    const { canvas, props, onPan } = mountCanvas()

    pointer(canvas, 'pointerdown')
    pointer(canvas, 'pointermove', { clientX: 120 })

    props.value = { ...props.value, disabled: true }

    await nextTick()

    expect(releasePointerCapture).toHaveBeenCalledExactlyOnceWith(1)

    pointer(canvas, 'pointermove', { clientX: 150 })

    expect(onPan).toHaveBeenCalledTimes(1)
  })

  it('restores interaction when enabled again', async () => {
    const { props, getNode, onSelect } = mountCanvas({
      disabled: true,
    })

    props.value = { ...props.value, disabled: false }

    await nextTick()

    const node = getNode('.button Class definition')

    expect(node.getAttribute('tabindex')).toBe('0')

    click(node)

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
  })

  it('disconnects observers and removes wheel listeners on unmount', () => {
    const { canvas, onZoom, unmount } = mountCanvas()

    const removeListener = vi.spyOn(canvas, 'removeEventListener')

    unmount()

    expect(disconnect).toHaveBeenCalledTimes(1 + edges.length)

    expect(removeListener).toHaveBeenCalledWith('wheel', expect.any(Function))

    wheel(canvas, { ctrlKey: true })

    expect(onZoom).not.toHaveBeenCalled()
  })

  it('releases an active pointer when unmounted', () => {
    const { canvas, unmount } = mountCanvas()

    pointer(canvas, 'pointerdown')

    unmount()

    expect(releasePointerCapture).toHaveBeenCalledExactlyOnceWith(1)
  })
})

describe('UiGraphCanvas keyboard navigation', () => {
  it('exposes only one node in the tab order', () => {
    const { canvas, getNode } = mountCanvas()

    expect(canvas.querySelectorAll('button[data-node-id][tabindex="0"]')).toHaveLength(1)

    expect(getNode('.button Class definition').getAttribute('tabindex')).toBe('0')

    expect(getNode('.button Class reference').getAttribute('tabindex')).toBe('-1')
  })

  it('uses the initially selected node as the tab entry point', () => {
    const { canvas, getNode } = mountCanvas({
      modelValue: 'reference',
    })

    expect(canvas.querySelectorAll('button[data-node-id][tabindex="0"]')).toHaveLength(1)

    expect(getNode('.button Class reference').getAttribute('tabindex')).toBe('0')
  })

  it('moves focus spatially without changing selection', async () => {
    const { getNode, onSelect, props } = mountCanvas()

    const definition = getNode('.button Class definition')
    const reference = getNode('.button Class reference')

    definition.focus()

    const event = key(definition, 'ArrowRight')

    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(reference)
    expect(reference.getAttribute('tabindex')).toBe('0')
    expect(definition.getAttribute('tabindex')).toBe('-1')
    expect(onSelect).not.toHaveBeenCalled()
    expect(props.value.modelValue).toBeNull()
  })

  it('navigates vertically between nodes in the same column', async () => {
    const { getNode, onSelect } = mountCanvas()

    const definition = getNode('.button Class definition')
    const conflict = getNode(nodes[2]?.label ?? '')

    definition.focus()
    key(definition, 'ArrowDown')

    await nextTick()

    expect(document.activeElement).toBe(conflict)

    key(conflict, 'ArrowUp')

    await nextTick()

    expect(document.activeElement).toBe(definition)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('navigates to the first and last nodes in layout order', async () => {
    const { getNode, onSelect } = mountCanvas()

    const first = getNode(
      layout.nodes[0]?.node.description
        ? `${layout.nodes[0].node.label} ${layout.nodes[0].node.description}`
        : (layout.nodes[0]?.node.label ?? ''),
    )

    const lastItem = layout.nodes[layout.nodes.length - 1]

    if (!lastItem) {
      throw new Error('Expected a nonempty graph layout')
    }

    const last = getNode(
      lastItem.node.description
        ? `${lastItem.node.label} ${lastItem.node.description}`
        : lastItem.node.label,
    )

    first.focus()
    key(first, 'End')

    await nextTick()

    expect(document.activeElement).toBe(last)

    key(last, 'Home')

    await nextTick()

    expect(document.activeElement).toBe(first)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('does not wrap focus at a spatial boundary', () => {
    const { getNode, onSelect } = mountCanvas()

    const definition = getNode('.button Class definition')

    definition.focus()
    key(definition, 'ArrowLeft')

    expect(document.activeElement).toBe(definition)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('selects the focused destination only after activation', async () => {
    const { getNode, onSelect } = mountCanvas()

    const definition = getNode('.button Class definition')
    const reference = getNode('.button Class reference')

    definition.focus()
    key(definition, 'ArrowRight')

    await nextTick()

    expect(onSelect).not.toHaveBeenCalled()

    key(reference, 'Enter')

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('reference')
  })

  it.each(['Enter', ' '])('does not repeatedly activate a node while holding %s', (value) => {
    const { getNode, onSelect } = mountCanvas()

    const node = getNode('.button Class definition')

    key(node, value)
    key(node, value, { repeat: true })

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
  })

  it('returns focus to the canvas using Escape', async () => {
    const { canvas, getNode, onSelect, onPan } = mountCanvas()

    const node = getNode('.button Class definition')

    node.focus()

    const event = key(node, 'Escape')

    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(canvas)
    expect(onSelect).not.toHaveBeenCalled()

    key(canvas, 'ArrowLeft')

    expect(onPan).toHaveBeenLastCalledWith({ x: 40, y: 0 })
  })

  it('allows Tab to leave node navigation', () => {
    const { getNode, onSelect } = mountCanvas()

    const event = key(getNode('.button Class definition'), 'Tab')

    expect(event.defaultPrevented).toBe(false)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { shiftKey: true },
    { isComposing: true },
  ])('ignores modified node navigation events', (modifiers) => {
    const { getNode, onSelect, onPan } = mountCanvas()

    const definition = getNode('.button Class definition')

    definition.focus()
    onPan.mockClear()

    const event = key(definition, 'ArrowRight', modifiers)

    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(definition)
    expect(onSelect).not.toHaveBeenCalled()
    expect(onPan).not.toHaveBeenCalled()
  })

  it('does not pan when the focused node is already visible', () => {
    const { getNode, onPan } = mountCanvas()

    getNode('.button Class definition').focus()

    expect(onPan).not.toHaveBeenCalled()
  })

  it('reveals a focused node outside the left viewport boundary', () => {
    const { getNode, onPan, onSelect } = mountCanvas({
      viewport: { x: -100, y: 0, scale: 1 },
    })

    getNode('.button Class definition').focus()

    expect(onPan).toHaveBeenCalledExactlyOnceWith({ x: 88, y: 0 })
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('reveals a focused node outside the upper viewport boundary', () => {
    const { getNode, onPan } = mountCanvas({
      viewport: { x: 0, y: -100, scale: 1 },
    })

    getNode('.button Class definition').focus()

    expect(onPan).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 88 })
  })

  it('centers a focused node that is wider than the viewport', () => {
    const { getNode, onPan } = mountCanvas({
      viewport: { x: 0, y: 0, scale: 4 },
    })

    getNode('.button Class definition').focus()

    expect(onPan).toHaveBeenCalledExactlyOnceWith({ x: -128, y: 0 })
  })

  it('does not reveal nodes before positive canvas measurement', () => {
    bounds = new DOMRect(0, 0, 0, 0)

    const { getNode, onPan } = mountCanvas()

    getNode('.button Class definition').focus()

    expect(onPan).not.toHaveBeenCalled()
  })

  it('updates the tab entry point after pointer selection', async () => {
    const { canvas, getNode } = mountCanvas()

    const reference = getNode('.button Class reference')

    click(reference)

    await nextTick()

    expect(reference.getAttribute('tabindex')).toBe('0')

    expect(canvas.querySelectorAll('button[data-node-id][tabindex="0"]')).toHaveLength(1)
  })

  it('falls back to an available tab entry when a node is removed', async () => {
    const { props, getNode } = mountCanvas()

    getNode('.button Class reference').focus()

    props.value = {
      ...props.value,
      layout: createGraphLayout(
        nodes.filter((node) => node.id !== 'reference'),
        edges,
      ),
    }

    await nextTick()

    await nextTick()

    const replacement = getNode('.button Class definition')

    expect(replacement.getAttribute('tabindex')).toBe('0')
    expect(document.activeElement).toBe(replacement)
  })

  it('restores focus to the selected node when the focused node is removed', async () => {
    const { props, getNode, onSelect } = mountCanvas({
      modelValue: 'reference',
    })

    getNode(nodes[2]?.label ?? '').focus()

    props.value = {
      ...props.value,
      layout: createGraphLayout(
        nodes.filter((node) => node.id !== 'conflict'),
        edges,
      ),
    }

    await nextTick()
    await nextTick()

    const replacement = getNode('.button Class reference')

    expect(document.activeElement).toBe(replacement)
    expect(replacement.getAttribute('tabindex')).toBe('0')
    expect(replacement.getAttribute('aria-pressed')).toBe('true')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('restores focus to the canvas when all nodes are removed', async () => {
    const { canvas, props, getNode, onSelect } = mountCanvas()

    getNode('.button Class reference').focus()

    props.value = {
      ...props.value,
      layout: createGraphLayout([], []),
    }

    await nextTick()
    await nextTick()

    expect(canvas.querySelectorAll('button[data-node-id]')).toHaveLength(0)
    expect(document.activeElement).toBe(canvas)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('preserves focus when the focused node survives a layout update', async () => {
    const { props, getNode, onSelect } = mountCanvas()

    const reference = getNode('.button Class reference')

    reference.focus()

    props.value = {
      ...props.value,
      layout: createGraphLayout(
        nodes.filter((node) => node.id !== 'conflict'),
        edges,
      ),
    }

    await nextTick()
    await nextTick()

    expect(getNode('.button Class reference')).toBe(reference)
    expect(document.activeElement).toBe(reference)
    expect(reference.getAttribute('tabindex')).toBe('0')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when a previously focused node is removed', async () => {
    const { props, getNode, onSelect } = mountCanvas()
    const outside = document.createElement('button')

    document.body.append(outside)

    try {
      getNode('.button Class reference').focus()
      outside.focus()

      props.value = {
        ...props.value,
        layout: createGraphLayout(
          nodes.filter((node) => node.id !== 'reference'),
          edges,
        ),
      }

      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(outside)
      expect(onSelect).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('does not automatically focus a node during initial rendering', async () => {
    const outside = document.createElement('button')

    document.body.append(outside)

    try {
      outside.focus()

      const { getNode, onSelect } = mountCanvas({
        modelValue: 'reference',
      })

      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(outside)
      expect(getNode('.button Class reference').getAttribute('tabindex')).toBe('0')
      expect(onSelect).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('does not restore node focus when the graph becomes disabled', async () => {
    const { canvas, props, getNode, onSelect } = mountCanvas()

    getNode('.button Class reference').focus()

    props.value = {
      ...props.value,
      disabled: true,
      layout: createGraphLayout(
        nodes.filter((node) => node.id !== 'reference'),
        edges,
      ),
    }

    await nextTick()
    await nextTick()

    expect(canvas.contains(document.activeElement)).toBe(false)
    expect(getNode('.button Class definition').disabled).toBe(true)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('prevents keyboard navigation when disabled', () => {
    const { getNode, onSelect, onPan } = mountCanvas({
      disabled: true,
    })

    const node = getNode('.button Class definition')

    key(node, 'ArrowRight')
    key(node, 'Home')
    key(node, 'Enter')

    expect(onSelect).not.toHaveBeenCalled()
    expect(onPan).not.toHaveBeenCalled()
  })

  it('maintains a bounded tab order for representative large graphs', async () => {
    const largeNodes: readonly UiGraphNode[] = Array.from({ length: 1500 }, (_, index) => ({
      id: `node-${index}`,
      label: `Node ${index}`,
    }))

    const { canvas } = mountCanvas({
      layout: createGraphLayout(largeNodes, []),
    })

    await nextTick()

    const renderedNodes = canvas.querySelectorAll('button[data-node-id]')

    expect(renderedNodes.length).toBeGreaterThan(0)
    expect(renderedNodes.length).toBeLessThan(20)

    expect(canvas.querySelectorAll('button[data-node-id][tabindex="0"]')).toHaveLength(1)

    expect(canvas.getAttribute('tabindex')).toBe('0')
  })
})

describe('UiGraphCanvas relationship emphasis', () => {
  const emphasisNodes: readonly UiGraphNode[] = [
    { id: 'a', label: 'A', tone: 'success' },
    { id: 'b', label: 'B', tone: 'primary' },
    { id: 'c', label: 'C', tone: 'information' },
    { id: 'd', label: 'D', tone: 'warning' },
    { id: 'e', label: 'E', tone: 'neutral' },
  ]

  const emphasisEdges: readonly UiGraphEdge[] = [
    { id: 'ab', source: 'a', target: 'b', label: 'Defines' },
    { id: 'bc', source: 'b', target: 'c', label: 'References' },
    {
      id: 'cd',
      source: 'c',
      target: 'd',
      label: 'Potential conflict',
      directed: false,
      tone: 'warning',
    },
    { id: 'bb', source: 'b', target: 'b', label: 'Self relationship' },
  ]

  const emphasisLayout = createGraphLayout(emphasisNodes, emphasisEdges)

  function getMutedNodeIds(canvas: HTMLDivElement): string[] {
    return Array.from(canvas.querySelectorAll<HTMLButtonElement>('.ui-graph-node--muted')).map(
      (node) => node.dataset.nodeId ?? '',
    )
  }

  function getEdgeLabels(canvas: HTMLDivElement, modifier: string): string[] {
    const edgeIds = new Set(
      Array.from(
        canvas.querySelectorAll<SVGGElement>(`.ui-graph-canvas__edge--${modifier}`),
        (edge) => edge.dataset.edgeId,
      ),
    )

    return Array.from(canvas.querySelectorAll('.ui-graph-edge-label'))
      .filter((label) => {
        const edge = label.closest<HTMLElement>('[data-edge-id]')

        return edge?.dataset.edgeId !== undefined && edgeIds.has(edge.dataset.edgeId)
      })
      .map((label) => label.textContent?.trim() ?? '')
  }

  it('displays all nodes and edges normally without selection', () => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
    })

    expect(getMutedNodeIds(canvas).sort()).toEqual([])
    expect(getEdgeLabels(canvas, 'muted')).toEqual([])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual([])
  })

  it('preserves the selected node and its immediate neighbors', () => {
    const { canvas, getNode } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    expect(getMutedNodeIds(canvas).sort()).toEqual(['d', 'e'])

    expect(getNode('B').classList.contains('ui-graph-node--selected')).toBe(true)
  })

  it('emphasizes incoming, outgoing and self relationships', () => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    expect(getEdgeLabels(canvas, 'emphasized')).toEqual([
      'Defines',
      'References',
      'Self relationship',
    ])

    expect(getEdgeLabels(canvas, 'muted')).toEqual(['Potential conflict'])
  })

  it('does not recursively emphasize indirect relationships', () => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'a',
    })

    expect(getMutedNodeIds(canvas).sort()).toEqual(['c', 'd', 'e'])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual(['Defines'])
  })

  it.each(['c', 'd'])('emphasizes undirected relationships from endpoint %s', (modelValue) => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
      modelValue,
    })

    expect(getEdgeLabels(canvas, 'emphasized')).toContain('Potential conflict')

    expect(getMutedNodeIds(canvas)).not.toContain('c')
    expect(getMutedNodeIds(canvas)).not.toContain('d')
  })

  it('preserves semantic tone classes on muted nodes', () => {
    const { getNode } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    expect(getNode('D').classList.contains('ui-graph-node--warning')).toBe(true)

    expect(getNode('D').classList.contains('ui-graph-node--muted')).toBe(true)
  })

  it('handles selection of an isolated node', () => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'e',
    })

    expect(getMutedNodeIds(canvas).sort()).toEqual(['a', 'b', 'c', 'd'])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual([])
    expect(getEdgeLabels(canvas, 'muted')).toHaveLength(4)
  })

  it('does not mute the graph for an unknown selection', () => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'missing',
    })

    expect(getMutedNodeIds(canvas).sort()).toEqual([])
    expect(getEdgeLabels(canvas, 'muted')).toEqual([])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual([])
  })

  it('updates emphasis when controlled selection changes', async () => {
    const { canvas, props } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'a',
    })

    props.value = {
      ...props.value,
      modelValue: 'd',
    }

    await nextTick()

    expect(getMutedNodeIds(canvas).sort()).toEqual(['a', 'b', 'e'])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual(['Potential conflict'])
  })

  it('restores normal appearance when selection is cleared', async () => {
    const { canvas, props } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    props.value = {
      ...props.value,
      modelValue: null,
    }

    await nextTick()

    expect(getMutedNodeIds(canvas).sort()).toEqual([])
    expect(getEdgeLabels(canvas, 'muted')).toEqual([])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual([])
  })

  it('does not change emphasis when controlled selection is rejected', async () => {
    const { canvas, getNode, onSelect } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    click(getNode('E'))

    await nextTick()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('e')
    expect(getMutedNodeIds(canvas).sort()).toEqual(['d', 'e'])
  })

  it('updates emphasis when relationships change', async () => {
    const { canvas, props } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    props.value = {
      ...props.value,
      layout: createGraphLayout(emphasisNodes, [
        { id: 'be', source: 'b', target: 'e', label: 'Uses' },
      ]),
    }

    await nextTick()

    expect(getMutedNodeIds(canvas).sort()).toEqual(['a', 'c', 'd'])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual(['Uses'])
  })

  it('restores normal emphasis when the selected node is removed', async () => {
    const { canvas, props } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    props.value = {
      ...props.value,
      layout: createGraphLayout(
        emphasisNodes.filter((node) => node.id !== 'b'),
        emphasisEdges,
      ),
    }

    await nextTick()

    expect(getMutedNodeIds(canvas).sort()).toEqual([])
    expect(getEdgeLabels(canvas, 'muted')).toEqual([])
    expect(getEdgeLabels(canvas, 'emphasized')).toEqual([])
  })

  it('keeps muted nodes available for keyboard navigation', async () => {
    const { getNode, onSelect } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
    })

    const isolated = getNode('E')

    isolated.focus()

    await nextTick()

    expect(document.activeElement).toBe(isolated)
    expect(isolated.getAttribute('tabindex')).toBe('0')
    expect(isolated.getAttribute('aria-pressed')).toBe('false')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('retains relationship emphasis while interaction is disabled', () => {
    const { canvas } = mountCanvas({
      layout: emphasisLayout,
      modelValue: 'b',
      disabled: true,
    })

    expect(getMutedNodeIds(canvas).sort()).toEqual(['d', 'e'])
    expect(getEdgeLabels(canvas, 'emphasized')).toHaveLength(3)
  })
})

describe('UiGraphCanvas viewport-aware rendering', () => {
  const largeNodes: readonly UiGraphNode[] = Array.from({ length: 1500 }, (_, index) => ({
    id: `node-${index}`,
    label: `Node ${index}`,
  }))

  const largeEdges: readonly UiGraphEdge[] = Array.from({ length: 1499 }, (_, index) => ({
    id: `edge-${index}`,
    source: `node-${index}`,
    target: `node-${index + 1}`,
    label: 'Uses',
  }))

  const largeLayout = createGraphLayout(largeNodes, largeEdges, {
    ...defaultGraphLayoutOptions,
    direction: 'vertical',
  })

  function getRenderedNodeIds(canvas: HTMLDivElement): string[] {
    return Array.from(
      canvas.querySelectorAll<HTMLButtonElement>('[data-node-id]'),
      (node) => node.dataset.nodeId ?? '',
    )
  }

  function getRenderedEdgeLabels(canvas: HTMLDivElement): string[] {
    return Array.from(
      canvas.querySelectorAll('.ui-graph-edge-label'),
      (label) => label.textContent?.trim() ?? '',
    )
  }

  it('retains all elements in small graphs', async () => {
    const { canvas } = mountCanvas({
      viewport: { x: -10000, y: -10000, scale: 1 },
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toHaveLength(3)
    expect(getRenderedEdgeLabels(canvas)).toHaveLength(2)
  })

  it('reduces rendered elements without modifying the complete layout', async () => {
    const { canvas, props } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const renderedNodes = getRenderedNodeIds(canvas)
    const renderedEdges = getRenderedEdgeLabels(canvas)

    expect(renderedNodes.length).toBeGreaterThan(0)
    expect(renderedNodes.length).toBeLessThan(20)
    expect(renderedEdges.length).toBeGreaterThan(0)
    expect(renderedEdges.length).toBeLessThan(20)
    expect(props.value.layout.nodes).toHaveLength(1500)
    expect(props.value.layout.edges).toHaveLength(1499)
  })

  it('retains nodes inside the viewport overscan', async () => {
    const { canvas } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toContain('node-7')
    expect(getRenderedNodeIds(canvas)).not.toContain('node-10')
  })

  it('updates rendered nodes when the viewport is panned', async () => {
    const { canvas, props } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toContain('node-1')
    expect(getRenderedNodeIds(canvas)).not.toContain('node-100')

    props.value = {
      ...props.value,
      viewport: { x: 0, y: -8000, scale: 1 },
    }

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toContain('node-100')
    expect(getRenderedNodeIds(canvas)).not.toContain('node-1')
    expect(getRenderedNodeIds(canvas)).toContain('node-0')
  })

  it('renders more nodes when zooming out', async () => {
    const { canvas, props } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const initialCount = getRenderedNodeIds(canvas).length

    props.value = {
      ...props.value,
      viewport: { x: 0, y: 0, scale: 0.5 },
    }

    await nextTick()

    expect(getRenderedNodeIds(canvas).length).toBeGreaterThan(initialCount)
  })

  it('renders fewer nodes when zooming in', async () => {
    const { canvas, props } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const initialCount = getRenderedNodeIds(canvas).length

    props.value = {
      ...props.value,
      viewport: { x: 0, y: 0, scale: 2 },
    }

    await nextTick()

    expect(getRenderedNodeIds(canvas).length).toBeLessThan(initialCount)
  })

  it('updates visibility when the canvas is resized', async () => {
    const { canvas } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const initialCount = getRenderedNodeIds(canvas).length

    bounds = new DOMRect(50, 20, 640, 960)

    resizeCallback?.()

    await nextTick()

    expect(getRenderedNodeIds(canvas).length).toBeGreaterThan(initialCount)
  })

  it('defers large graph rendering without valid measurements', async () => {
    bounds = new DOMRect(0, 0, 0, 0)

    const { canvas, props } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toHaveLength(0)
    expect(getRenderedEdgeLabels(canvas)).toHaveLength(0)
    expect(canvas.querySelectorAll('.ui-graph-canvas__edge-path')).toHaveLength(0)
    expect(props.value.layout.nodes).toHaveLength(1500)
    expect(props.value.layout.edges).toHaveLength(1499)
    expect(observe).toHaveBeenCalledExactlyOnceWith(canvas)
  })

  it('renders the visible subset when valid measurements become available', async () => {
    bounds = new DOMRect(0, 0, 0, 0)

    const { canvas } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toHaveLength(0)
    expect(getRenderedEdgeLabels(canvas)).toHaveLength(0)

    bounds = new DOMRect(50, 20, 640, 480)

    resizeCallback?.()

    await nextTick()

    expect(getRenderedNodeIds(canvas).length).toBeGreaterThan(0)
    expect(getRenderedNodeIds(canvas).length).toBeLessThan(20)
    expect(getRenderedEdgeLabels(canvas).length).toBeGreaterThan(0)
    expect(getRenderedEdgeLabels(canvas).length).toBeLessThan(20)
    expect(observe).toHaveBeenCalledTimes(1 + getRenderedEdgeLabels(canvas).length)
  })

  it('avoids mounting offscreen labels during initial rendering', async () => {
    const { canvas } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const renderedLabels = getRenderedEdgeLabels(canvas)

    expect(renderedLabels.length).toBeGreaterThan(0)
    expect(renderedLabels.length).toBeLessThan(20)
    expect(observe).toHaveBeenCalledTimes(1 + renderedLabels.length)
    expect(disconnect).not.toHaveBeenCalled()
  })

  it('retains crossing edges with both endpoints outside the viewport', async () => {
    const crossingEdge: UiGraphEdge = {
      id: 'crossing',
      source: 'node-0',
      target: 'node-1499',
      label: 'Crossing relationship',
    }

    const { canvas } = mountCanvas({
      layout: createGraphLayout(largeNodes, [...largeEdges, crossingEdge], {
        ...defaultGraphLayoutOptions,
        direction: 'vertical',
      }),
      viewport: { x: 0, y: -40000, scale: 1 },
      modelValue: 'node-500',
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).not.toContain('node-0')
    expect(getRenderedNodeIds(canvas)).not.toContain('node-1499')
    expect(getRenderedEdgeLabels(canvas)).toContain('Crossing relationship')
  })

  it('retains the selected node outside the viewport', async () => {
    const { canvas, getNode } = mountCanvas({
      layout: largeLayout,
      modelValue: 'node-1499',
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toContain('node-1499')
    expect(getNode('Node 1499').getAttribute('aria-pressed')).toBe('true')
    expect(canvas.querySelectorAll('.ui-graph-node--selected')).toHaveLength(1)
  })

  it('retains focused nodes when the viewport moves away', async () => {
    const { canvas, props, getNode } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const node = getNode('Node 2')

    node.focus()

    props.value = {
      ...props.value,
      viewport: { x: 0, y: -8000, scale: 1 },
    }

    await nextTick()

    expect(getRenderedNodeIds(canvas)).toContain('node-2')
    expect(document.activeElement).toBe(node)
    expect(node.getAttribute('tabindex')).toBe('0')
  })

  it('navigates to a previously unmounted node using End', async () => {
    const { canvas, getNode, onPan, onSelect } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).not.toContain('node-1499')

    const first = getNode('Node 0')

    first.focus()

    const event = key(first, 'End')

    await nextTick()
    await nextTick()

    const last = getNode('Node 1499')

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(last)
    expect(last.getAttribute('tabindex')).toBe('0')
    expect(onPan).toHaveBeenCalled()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('navigates back to a previously unmounted node using Home', async () => {
    const { canvas, getNode, onSelect } = mountCanvas({
      layout: largeLayout,
      viewport: { x: 0, y: -119920, scale: 1 },
      modelValue: 'node-1499',
    })

    await nextTick()

    expect(getRenderedNodeIds(canvas)).not.toContain('node-0')

    const last = getNode('Node 1499')

    last.focus()
    key(last, 'Home')

    await nextTick()
    await nextTick()

    expect(document.activeElement).toBe(getNode('Node 0'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('does not steal focus after the user leaves the canvas', async () => {
    const { canvas, getNode } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const first = getNode('Node 0')

    first.focus()
    key(first, 'End')
    canvas.focus()

    await nextTick()
    await nextTick()

    expect(document.activeElement).toBe(canvas)
  })

  it('does not complete pending keyboard focus when disabled', async () => {
    const { canvas, props, getNode } = mountCanvas({
      layout: largeLayout,
    })

    await nextTick()

    const first = getNode('Node 0')

    first.focus()
    key(first, 'End')

    props.value = {
      ...props.value,
      disabled: true,
    }

    await nextTick()
    await nextTick()

    expect(canvas.querySelector('[data-node-id="node-1499"]')).toBeNull()
    expect(document.activeElement?.getAttribute('data-node-id')).not.toBe('node-1499')
  })

  it('preserves relationship emphasis across viewport changes', async () => {
    const { canvas, props, getNode } = mountCanvas({
      layout: largeLayout,
      modelValue: 'node-100',
    })

    await nextTick()

    props.value = {
      ...props.value,
      viewport: { x: 0, y: -8000, scale: 1 },
    }

    await nextTick()

    expect(canvas.querySelectorAll('.ui-graph-canvas__edge--emphasized')).toHaveLength(2)

    expect(getNode('Node 99').classList.contains('ui-graph-node--muted')).toBe(false)

    expect(getNode('Node 101').classList.contains('ui-graph-node--muted')).toBe(false)

    expect(getNode('Node 102').classList.contains('ui-graph-node--muted')).toBe(true)
  })
})
