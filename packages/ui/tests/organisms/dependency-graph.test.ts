import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiDependencyGraph from '../../src/organisms/dependency-graph/UiDependencyGraph.vue'
import type { UiDependencyGraphProps } from '../../src/organisms/dependency-graph/types.js'
import type { UiGraphEdge, UiGraphNode, UiGraphViewport } from '../../src/graph/types.js'
import UiGraphCanvas from '../../src/molecules/graph-canvas/UiGraphCanvas.vue'
import type { UiGraphCanvasProps } from '../../src/molecules/graph-canvas/types.js'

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
    label: 'Potential conflict',
    tone: 'warning',
    group: 'definitions',
  },
]

const edges: readonly UiGraphEdge[] = [
  {
    id: 'reference-edge',
    source: 'reference',
    target: 'definition',
    label: 'References',
  },
  {
    id: 'conflict-edge',
    source: 'definition',
    target: 'conflict',
    label: 'Potential conflict',
    tone: 'warning',
    directed: false,
  },
]

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

let bounds: DOMRect
let resizeCallback: (() => void) | undefined

function mountGraph(overrides: Partial<UiDependencyGraphProps> = {}, acceptSelection = false) {
  const props = ref<UiDependencyGraphProps>({
    nodes,
    edges,
    modelValue: null,
    label: 'Style dependency graph',
    ...overrides,
  })

  const onSelect = vi.fn((value: string | null) => {
    if (acceptSelection) {
      props.value = {
        ...props.value,
        modelValue: value,
      }
    }
  })

  const onUpdateExpanded = vi.fn()

  const container = document.createElement('div')
  const app = createApp({
    render: () =>
      h(UiDependencyGraph, {
        ...props.value,
        'onUpdate:modelValue': onSelect,
        'onUpdate:expanded': onUpdateExpanded,
      }),
  })

  let renderedViewport: UiGraphViewport | undefined

  app.mixin({
    mounted() {
      if (this.$options === UiGraphCanvas || this.$.type === UiGraphCanvas) {
        renderedViewport = (this.$props as UiGraphCanvasProps).viewport
      }
    },
    updated() {
      if (this.$options === UiGraphCanvas || this.$.type === UiGraphCanvas) {
        renderedViewport = (this.$props as UiGraphCanvasProps).viewport
      }
    },
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  function getCanvas(): HTMLDivElement {
    const canvas = container.querySelector<HTMLDivElement>('.ui-dependency-graph__canvas')

    if (!canvas) {
      throw new Error('Graph canvas was not rendered')
    }

    return canvas
  }

  function getButton(label: string): HTMLButtonElement {
    const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)

    if (!button) {
      throw new Error(`Graph control was not rendered: ${label}`)
    }

    return button
  }

  function getNode(label: string): HTMLButtonElement {
    const node = Array.from(
      getCanvas().querySelectorAll<HTMLButtonElement>('button[data-node-id]'),
    ).find((element) => element.getAttribute('aria-label') === label)

    if (!node) {
      throw new Error(`Graph node was not rendered: ${label}`)
    }

    return node
  }

  function getListNode(id: string): HTMLButtonElement {
    const button = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-node-id]'),
    ).find((element) => element.dataset.nodeId === id)

    if (!button) {
      throw new Error(`List node was not rendered: ${id}`)
    }

    return button
  }

  function getRadio(value: 'graph' | 'list'): HTMLInputElement {
    const radio = container.querySelector<HTMLInputElement>(`input[type="radio"][value="${value}"]`)

    if (!radio) {
      throw new Error(`Presentation option was not rendered: ${value}`)
    }

    return radio
  }

  function getTransform(): string {
    if (!renderedViewport) {
      throw new Error('Graph viewport was not received by the canvas')
    }

    const { x, y, scale } = renderedViewport

    return `translate(${x}px, ${y}px) scale(${scale})`
  }

  function getScale(): string | undefined {
    return container
      .querySelector('[aria-label="Graph controls"] [aria-live="polite"]')
      ?.textContent?.trim()
  }

  return {
    container,
    props,
    onSelect,
    onUpdateExpanded,
    getCanvas,
    getButton,
    getNode,
    getListNode,
    getRadio,
    getTransform,
    getScale,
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

function key(target: Element, value: string): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: value,
    }),
  )
}

async function settleUpdates(): Promise<void> {
  await nextTick()
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  bounds = new DOMRect(0, 0, 640, 480)
  resizeCallback = undefined

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => bounds)

  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: () => void) {}

      observe(element: Element): void {
        if (element.classList.contains('ui-graph-canvas')) {
          resizeCallback = this.callback
        }
      }

      disconnect = vi.fn()
    },
  )
})

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('UiDependencyGraph', () => {
  it('renders an accessible graph group', () => {
    const { container } = mountGraph()

    const group = container.querySelector('[role="group"][aria-label="Style dependency graph"]')

    expect(group).not.toBeNull()
    expect(group?.getAttribute('aria-disabled')).toBe('false')
  })

  it('uses graph presentation by default', () => {
    const { getCanvas, getRadio, container } = mountGraph()

    expect(getRadio('graph').checked).toBe(true)
    expect(getRadio('list').checked).toBe(false)
    expect(getCanvas().getAttribute('aria-label')).toBe('Style dependency graph canvas')
    expect(container.querySelector('.ui-graph-list')).toBeNull()
  })

  it('renders all graph nodes and edges', () => {
    const { getCanvas } = mountGraph()

    expect(getCanvas().querySelectorAll('button[data-node-id]')).toHaveLength(3)

    expect(getCanvas().querySelectorAll('.ui-graph-canvas__edge-path')).toHaveLength(2)
  })

  it('renders only the zoom controls in the graph toolbar', () => {
    const { container, getButton } = mountGraph()

    const controls = container.querySelector('[aria-label="Graph controls"]')

    expect(controls?.querySelectorAll('button')).toHaveLength(2)
    expect(getButton('Zoom in')).toBeDefined()
    expect(getButton('Zoom out')).toBeDefined()
    expect(
      container.querySelector('.ui-dependency-graph__toolbar')?.querySelectorAll('button'),
    ).toHaveLength(2)
    expect(container.querySelector('dialog')).toBeNull()
  })

  it('forwards controlled expansion and collapse requests', async () => {
    const { props, getButton, onUpdateExpanded } = mountGraph({
      expandable: true,
    })

    await settleUpdates()

    const expand = getButton('Expand graph')

    expect(expand.getAttribute('aria-expanded')).toBe('false')
    expect(expand.disabled).toBe(false)

    expand.click()

    await settleUpdates()

    expect(onUpdateExpanded).toHaveBeenCalledExactlyOnceWith(true)
    expect(getButton('Expand graph').getAttribute('aria-expanded')).toBe('false')

    props.value = { ...props.value, expanded: true }

    await settleUpdates()

    const collapse = getButton('Collapse graph')

    expect(collapse.getAttribute('aria-expanded')).toBe('true')

    collapse.click()

    await settleUpdates()

    expect(onUpdateExpanded.mock.calls).toEqual([[true], [false]])
    expect(props.value.expanded).toBe(true)

    props.value = { ...props.value, expanded: false }

    await settleUpdates()

    expect(getButton('Expand graph').getAttribute('aria-expanded')).toBe('false')
  })

  it('requests collapse when switching an expanded graph to list presentation', async () => {
    const { container, props, getRadio, getListNode, onUpdateExpanded, onSelect } = mountGraph({
      expandable: true,
      expanded: true,
      modelValue: 'reference',
    })

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    expect(onUpdateExpanded).toHaveBeenCalledExactlyOnceWith(false)
    expect(props.value.expanded).toBe(true)
    expect(getRadio('list').checked).toBe(true)
    expect(container.querySelector('.ui-dependency-graph__canvas')).toBeNull()
    expect(container.querySelector('[aria-label="Graph controls"]')).toBeNull()
    expect(getListNode('reference').getAttribute('aria-pressed')).toBe('true')
    expect(onSelect).not.toHaveBeenCalled()

    props.value = { ...props.value, expanded: false }

    await settleUpdates()

    getRadio('graph').click()

    await settleUpdates()

    expect(getRadio('graph').checked).toBe(true)
    expect(onUpdateExpanded).toHaveBeenCalledTimes(1)
  })

  it('does not request collapse when switching an already collapsed graph to list presentation', async () => {
    const { getRadio, onUpdateExpanded } = mountGraph({
      expandable: true,
      expanded: false,
    })

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    expect(getRadio('list').checked).toBe(true)
    expect(onUpdateExpanded).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    'restores automatic viewport fitting when expanded changes to %s',
    async (expanded) => {
      const { props, getButton, getScale, getTransform } = mountGraph({
        expandable: true,
        expanded: !expanded,
      })

      await settleUpdates()

      expect(getScale()).toBe('100%')

      getButton('Zoom in').click()

      await settleUpdates()

      expect(getScale()).toBe('125%')

      const zoomedTransform = getTransform()

      props.value = { ...props.value, expanded }

      await settleUpdates()

      bounds = new DOMRect(0, 0, 800, 600)
      resizeCallback?.()

      await settleUpdates()

      expect(getScale()).toBe('100%')
      expect(getTransform()).not.toBe(zoomedTransform)
      expect(getTransform()).toBe('translate(136px, 208px) scale(1)')
    },
  )

  it('prevents expansion requests when the graph is disabled', async () => {
    const { getButton, onUpdateExpanded } = mountGraph({
      expandable: true,
      disabled: true,
    })

    await settleUpdates()

    const expand = getButton('Expand graph')

    expect(expand.disabled).toBe(true)

    expand.click()

    await settleUpdates()

    expect(onUpdateExpanded).not.toHaveBeenCalled()
  })

  it('fits the graph using measured canvas dimensions', async () => {
    bounds = new DOMRect(0, 0, 320, 240)

    const { getTransform, getScale } = mountGraph()

    await settleUpdates()

    expect(getScale()).toBe('60%')
    expect(getTransform()).not.toBe('translate(0px, 0px) scale(1)')
  })

  it('fits the graph with an initial selection', async () => {
    const { getTransform, getNode } = mountGraph({
      modelValue: 'reference',
    })

    await settleUpdates()

    expect(getTransform()).toBe('translate(56px, 148px) scale(1)')
    expect(getNode('.button Class reference').getAttribute('aria-pressed')).toBe('true')
  })

  it('waits for positive canvas dimensions before enabling controls', async () => {
    bounds = new DOMRect(0, 0, 0, 0)

    const { getButton } = mountGraph()

    await settleUpdates()

    expect(getButton('Zoom in').disabled).toBe(true)
    expect(getButton('Zoom out').disabled).toBe(true)

    bounds = new DOMRect(0, 0, 640, 480)
    resizeCallback?.()

    await settleUpdates()

    expect(getButton('Zoom in').disabled).toBe(false)
    expect(getButton('Zoom out').disabled).toBe(false)
  })

  it('fits the graph after the canvas becomes measurable', async () => {
    bounds = new DOMRect(0, 0, 0, 0)

    const { props, getButton, getNode, getTransform } = mountGraph()

    await settleUpdates()

    props.value = {
      ...props.value,
      modelValue: 'reference',
    }

    await settleUpdates()

    expect(getButton('Zoom in').disabled).toBe(true)
    expect(getNode('.button Class reference').getAttribute('aria-pressed')).toBe('true')
    expect(getTransform()).toBe('translate(0px, 0px) scale(1)')

    bounds = new DOMRect(0, 0, 640, 480)
    resizeCallback?.()

    await settleUpdates()

    expect(getButton('Zoom in').disabled).toBe(false)
    expect(getTransform()).toBe('translate(56px, 148px) scale(1)')
  })

  it('zooms in and out through the graph controls', async () => {
    const { getButton, getScale, getTransform } = mountGraph()

    await settleUpdates()

    const initialTransform = getTransform()

    expect(getScale()).toBe('100%')

    getButton('Zoom in').click()

    await nextTick()

    expect(getScale()).toBe('125%')
    expect(getTransform()).not.toBe(initialTransform)

    getButton('Zoom out').click()

    await nextTick()

    expect(getScale()).toBe('100%')
    expect(getTransform()).toBe(initialTransform)
  })

  it('enforces the maximum zoom level', async () => {
    const { getButton, getScale } = mountGraph()

    await settleUpdates()

    for (let index = 0; index < 20; index += 1) {
      getButton('Zoom in').click()
      await nextTick()
    }

    expect(getScale()).toBe('400%')
    expect(getButton('Zoom in').disabled).toBe(true)
  })

  it('enforces the minimum zoom level', async () => {
    const { getButton, getScale } = mountGraph()

    await settleUpdates()

    for (let index = 0; index < 20; index += 1) {
      getButton('Zoom out').click()
      await nextTick()
    }

    expect(getScale()).toBe('10%')
    expect(getButton('Zoom out').disabled).toBe(true)
  })

  it('updates the viewport when the canvas emits keyboard panning', async () => {
    const { getCanvas, getTransform } = mountGraph()

    await settleUpdates()

    const initialTransform = getTransform()

    key(getCanvas(), 'ArrowLeft')

    await nextTick()

    expect(getTransform()).not.toBe(initialTransform)

    key(getCanvas(), 'ArrowRight')

    await nextTick()

    expect(getTransform()).toBe(initialTransform)
  })

  it('supports anchored wheel zoom from the canvas', async () => {
    const { getCanvas, getScale, getTransform } = mountGraph()

    await settleUpdates()

    const initialTransform = getTransform()

    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
      deltaY: -100,
      clientX: 320,
      clientY: 240,
    })

    getCanvas().dispatchEvent(event)

    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(getScale()).toBe('122%')
    expect(getTransform()).not.toBe(initialTransform)
  })

  it('preserves zoom and adjusts the viewport center during resizing', async () => {
    const { getButton, getTransform } = mountGraph()

    await settleUpdates()

    getButton('Zoom in').click()

    await nextTick()

    bounds = new DOMRect(0, 0, 800, 600)
    resizeCallback?.()

    await settleUpdates()

    expect(getTransform()).toBe('translate(70px, 185px) scale(1.25)')
  })

  it('ignores zero-sized resize notifications', async () => {
    const { getButton, getTransform } = mountGraph()

    await settleUpdates()

    const transform = getTransform()

    bounds = new DOMRect(0, 0, 0, 0)
    resizeCallback?.()

    await settleUpdates()

    expect(getTransform()).toBe(transform)
    expect(getButton('Zoom in').disabled).toBe(false)
  })

  it('emits canvas selection without changing controlled state', async () => {
    const { getNode, onSelect, props } = mountGraph()

    await settleUpdates()

    const node = getNode('.button Class definition')

    click(node)

    await nextTick()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
    expect(props.value.modelValue).toBeNull()
    expect(node.getAttribute('aria-pressed')).toBe('false')
  })

  it('updates accepted canvas selection without moving the viewport', async () => {
    const { getNode, getTransform, props } = mountGraph({}, true)

    await settleUpdates()

    const initialTransform = getTransform()
    const node = getNode('.button Class reference')

    click(node)

    await settleUpdates()

    expect(props.value.modelValue).toBe('reference')
    expect(node.getAttribute('aria-pressed')).toBe('true')
    expect(getTransform()).toBe(initialTransform)
  })

  it('clears controlled selection through the canvas background', async () => {
    const { getCanvas, onSelect, props } = mountGraph({ modelValue: 'definition' }, true)

    await settleUpdates()

    click(getCanvas())

    await settleUpdates()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
    expect(props.value.modelValue).toBeNull()
    expect(getCanvas().querySelector('[aria-pressed="true"]')).toBeNull()
  })

  it('switches to the accessible list presentation', async () => {
    const { container, getRadio, getListNode } = mountGraph()

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    expect(getRadio('list').checked).toBe(true)
    expect(container.querySelector('.ui-dependency-graph__canvas')).toBeNull()
    expect(container.querySelector('[aria-label="Graph controls"]')).toBeNull()

    expect(container.querySelector('[aria-label="Style dependency graph list"]')).not.toBeNull()

    expect(getListNode('definition')).toBeDefined()
  })

  it('preserves the viewport when switching presentations', async () => {
    const { getButton, getCanvas, getRadio, getTransform } = mountGraph()

    await settleUpdates()

    getButton('Zoom in').click()
    key(getCanvas(), 'ArrowLeft')

    await nextTick()

    const transform = getTransform()

    getRadio('list').click()

    await settleUpdates()

    getRadio('graph').click()

    await settleUpdates()

    expect(getTransform()).toBe(transform)
  })

  it('shares selection between the canvas and list', async () => {
    const { getNode, getRadio, getListNode, props } = mountGraph({}, true)

    await settleUpdates()

    click(getNode('.button Class definition'))

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    expect(getListNode('definition').getAttribute('aria-pressed')).toBe('true')

    getListNode('reference').click()

    await settleUpdates()

    expect(props.value.modelValue).toBe('reference')

    getRadio('graph').click()

    await settleUpdates()

    expect(getNode('.button Class reference').getAttribute('aria-pressed')).toBe('true')
  })

  it('fits the graph using newly measured canvas dimensions', async () => {
    const { getRadio, getListNode, getTransform } = mountGraph({}, true)

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    getListNode('reference').click()

    await settleUpdates()

    bounds = new DOMRect(0, 0, 800, 600)

    getRadio('graph').click()

    await settleUpdates()

    expect(getTransform()).toBe('translate(136px, 208px) scale(1)')
  })

  it('preserves controlled selection when list navigation is rejected', async () => {
    const { getRadio, getListNode, onSelect, props } = mountGraph({
      modelValue: 'definition',
    })

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    getListNode('reference').click()

    await settleUpdates()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('reference')
    expect(props.value.modelValue).toBe('definition')

    expect(getListNode('definition').getAttribute('aria-pressed')).toBe('true')
  })

  it('responds to external selection changes', async () => {
    const { props, getNode, getTransform } = mountGraph()

    await settleUpdates()

    props.value = {
      ...props.value,
      modelValue: 'reference',
    }

    await settleUpdates()

    expect(getNode('.button Class reference').getAttribute('aria-pressed')).toBe('true')

    expect(getTransform()).toBe('translate(56px, 148px) scale(1)')
  })

  it('handles external selection of an unknown node', async () => {
    const { props, getCanvas, getTransform } = mountGraph()

    await settleUpdates()

    const transform = getTransform()

    props.value = {
      ...props.value,
      modelValue: 'missing',
    }

    await settleUpdates()

    expect(getTransform()).toBe(transform)
    expect(getCanvas().querySelector('[aria-pressed="true"]')).toBeNull()
  })

  it('renders an empty state without interactive controls', () => {
    const { container } = mountGraph({
      nodes: [],
      edges: [],
    })

    expect(container.textContent).toContain('No graph nodes available.')
    expect(container.querySelector('button')).toBeNull()
    expect(container.querySelector('input')).toBeNull()
    expect(container.querySelector('svg')).toBeNull()
  })

  it('supports a custom empty message', () => {
    const { container } = mountGraph({
      nodes: [],
      edges: [],
      emptyMessage: 'Nothing to explore.',
    })

    expect(container.textContent).toContain('Nothing to explore.')
  })

  it('initializes the viewport when an empty graph receives data', async () => {
    const { props, getScale, getCanvas } = mountGraph({
      nodes: [],
      edges: [],
    })

    props.value = {
      ...props.value,
      nodes,
      edges,
    }

    await settleUpdates()

    expect(getScale()).toBe('100%')
    expect(getCanvas().querySelectorAll('button[data-node-id]')).toHaveLength(3)
  })

  it('resets viewport initialization after the graph becomes empty', async () => {
    const { props, getButton, getTransform, container } = mountGraph()

    await settleUpdates()

    const initialTransform = getTransform()

    getButton('Zoom in').click()

    await nextTick()

    props.value = {
      ...props.value,
      nodes: [],
      edges: [],
    }

    await settleUpdates()

    expect(container.querySelector('.ui-dependency-graph__canvas')).toBeNull()

    props.value = {
      ...props.value,
      nodes,
      edges,
    }

    await settleUpdates()

    expect(getTransform()).toBe(initialTransform)
  })

  it('updates the graph when nodes and edges change', async () => {
    const { props, getCanvas } = mountGraph()

    await settleUpdates()

    props.value = {
      ...props.value,
      nodes: [{ id: 'replacement', label: 'Replacement' }],
      edges: [],
    }

    await settleUpdates()

    expect(getCanvas().querySelectorAll('button[data-node-id]')).toHaveLength(1)

    expect(getCanvas().querySelectorAll('.ui-graph-canvas__edge-path')).toHaveLength(0)
  })

  it('disables graph controls, selection and presentation switching', async () => {
    const { container, getButton, getRadio, getNode, getCanvas, getTransform, onSelect } =
      mountGraph({ disabled: true })

    await settleUpdates()

    const transform = getTransform()

    expect(container.querySelector('fieldset')?.disabled).toBe(true)
    expect(getButton('Zoom in').disabled).toBe(true)
    expect(getButton('Zoom out').disabled).toBe(true)

    getRadio('list').click()
    click(getNode('.button Class definition'))
    key(getCanvas(), 'ArrowLeft')

    await settleUpdates()

    expect(getRadio('graph').checked).toBe(true)
    expect(getTransform()).toBe(transform)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('disables list interactions when disabled state changes', async () => {
    const { props, getRadio, getListNode, onSelect } = mountGraph()

    await settleUpdates()

    getRadio('list').click()

    await settleUpdates()

    props.value = {
      ...props.value,
      disabled: true,
    }

    await settleUpdates()

    expect(getListNode('definition').disabled).toBe(true)

    getListNode('definition').click()

    expect(onSelect).not.toHaveBeenCalled()
  })

  it('restores interaction after being enabled', async () => {
    const { props, getButton, getRadio } = mountGraph({
      disabled: true,
    })

    await settleUpdates()

    props.value = {
      ...props.value,
      disabled: false,
    }

    await settleUpdates()

    expect(getButton('Zoom in').disabled).toBe(false)

    getRadio('list').click()

    await settleUpdates()

    expect(getRadio('list').checked).toBe(true)
  })
})

describe('UiDependencyGraph empty-state focus continuity', () => {
  it.each(['graph', 'list'] as const)(
    'restores container focus when the focused %s node disappears with the graph',
    async (presentation) => {
      const { container, props, getNode, getListNode, getRadio, onSelect, onUpdateExpanded } =
        mountGraph({ modelValue: 'definition' })

      await settleUpdates()

      if (presentation === 'list') {
        getRadio('list').click()
        await settleUpdates()
      }

      const node =
        presentation === 'graph' ? getNode('.button Class definition') : getListNode('definition')

      node.focus()

      expect(document.activeElement).toBe(node)

      props.value = {
        ...props.value,
        nodes: [],
        edges: [],
        modelValue: null,
      }

      await settleUpdates()

      const graph = container.querySelector('.ui-dependency-graph')

      expect(node.isConnected).toBe(false)
      expect(graph?.getAttribute('tabindex')).toBe('-1')
      expect(document.activeElement).toBe(graph)
      expect(container.textContent).toContain('No graph nodes available.')
      expect(onSelect).not.toHaveBeenCalled()
      expect(onUpdateExpanded).not.toHaveBeenCalled()
    },
  )

  it('restores container focus when the focused toolbar disappears', async () => {
    const { container, props, getButton, onSelect } = mountGraph()

    await settleUpdates()

    const zoom = getButton('Zoom in')

    zoom.focus()

    expect(document.activeElement).toBe(zoom)

    props.value = {
      ...props.value,
      nodes: [],
      edges: [],
    }

    await settleUpdates()

    expect(zoom.isConnected).toBe(false)
    expect(document.activeElement).toBe(container.querySelector('.ui-dependency-graph'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when the graph becomes empty', async () => {
    const { container, props, getNode, onSelect } = mountGraph()

    await settleUpdates()

    const outside = document.createElement('button')
    container.append(outside)

    getNode('.button Class definition').focus()
    outside.focus()

    props.value = {
      ...props.value,
      nodes: [],
      edges: [],
    }

    await settleUpdates()

    expect(document.activeElement).toBe(outside)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('does not automatically focus an initially empty graph', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)

    try {
      outside.focus()

      const { container, onSelect } = mountGraph({
        nodes: [],
        edges: [],
      })

      await settleUpdates()

      expect(document.activeElement).toBe(outside)
      expect(container.textContent).toContain('No graph nodes available.')
      expect(onSelect).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('preserves unrelated focus when an empty graph receives data', async () => {
    const { container, props, getCanvas, onSelect } = mountGraph({
      nodes: [],
      edges: [],
    })

    const outside = document.createElement('button')
    container.append(outside)
    outside.focus()

    props.value = {
      ...props.value,
      nodes,
      edges,
    }

    await settleUpdates()

    expect(document.activeElement).toBe(outside)
    expect(getCanvas().querySelectorAll('button[data-node-id]')).toHaveLength(3)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('does not restore focus when the graph becomes empty and disabled', async () => {
    const { container, props, getNode, onSelect } = mountGraph()

    await settleUpdates()

    getNode('.button Class definition').focus()

    props.value = {
      ...props.value,
      nodes: [],
      edges: [],
      disabled: true,
    }

    await settleUpdates()

    const graph = container.querySelector('.ui-dependency-graph')

    expect(graph?.getAttribute('aria-disabled')).toBe('true')
    expect(graph?.contains(document.activeElement)).toBe(false)
    expect(onSelect).not.toHaveBeenCalled()
  })
})
