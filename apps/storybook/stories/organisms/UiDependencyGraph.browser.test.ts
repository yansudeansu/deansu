import '@deansu/ui/styles.css'
import { UiDependencyGraph, type UiGraphNode } from '@deansu/ui'
import { expect, it, onTestFinished } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { dependencyGraphEdges, dependencyGraphNodes } from './dependency-graph-fixtures.js'

const nodes: readonly UiGraphNode[] = [
  {
    id: 'definition',
    label: '.button',
    description: 'Class definition',
    tone: 'success',
    group: 'definitions',
  },
]

it.each(['light', 'dark'])('applies viewport zoom in %s mode', async (theme) => {
  const root = document.createElement('div')
  const previous = document.documentElement.dataset.theme

  const app = createApp({
    render: () =>
      h(UiDependencyGraph, {
        nodes,
        edges: [],
        modelValue: null,
        label: 'Style dependency graph',
      }),
  })

  onTestFinished(() => {
    app.unmount()
    root.remove()

    if (previous === undefined) {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = previous
    }
  })

  document.documentElement.dataset.theme = theme
  document.body.append(root)
  app.mount(root)

  const content = root.querySelector<HTMLElement>('.ui-graph-canvas__content')
  const zoomIn = root.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')
  const zoomOut = root.querySelector<HTMLButtonElement>('button[aria-label="Zoom out"]')

  if (!content || !zoomIn || !zoomOut) {
    throw new Error('Missing graph markup')
  }

  function readTransform(element: HTMLElement): DOMMatrix {
    return new DOMMatrix(getComputedStyle(element).transform)
  }

  await expect.poll(() => getComputedStyle(content).transform).not.toBe('none')
  await expect.poll(() => zoomIn.disabled).toBe(false)

  const initial = readTransform(content)

  expect(initial.a).toBeGreaterThan(0)
  expect(initial.d).toBeCloseTo(initial.a)

  zoomIn.click()

  await expect.poll(() => readTransform(content).a).toBeCloseTo(initial.a * 1.25)

  zoomOut.click()

  await expect.poll(() => readTransform(content).a).toBeCloseTo(initial.a)
  await expect.poll(() => readTransform(content).e).toBeCloseTo(initial.e)
  await expect.poll(() => readTransform(content).f).toBeCloseTo(initial.f)
})

it.each(['light', 'dark'])('avoids overlapping graph labels in %s mode', async (theme) => {
  const root = document.createElement('div')
  const previous = document.documentElement.dataset.theme

  const app = createApp({
    render: () =>
      h(UiDependencyGraph, {
        nodes: dependencyGraphNodes,
        edges: dependencyGraphEdges,
        modelValue: null,
        label: 'Style dependency graph',
      }),
  })

  onTestFinished(() => {
    app.unmount()
    root.remove()

    if (previous === undefined) {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = previous
    }
  })

  document.documentElement.dataset.theme = theme
  document.body.append(root)
  app.mount(root)

  function getVisibleLabels(): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('.ui-graph-edge-label')).filter(
      (element) => getComputedStyle(element).visibility === 'visible',
    )
  }

  function overlaps(first: DOMRect, second: DOMRect): boolean {
    return (
      first.left < second.right &&
      first.right > second.left &&
      first.top < second.bottom &&
      first.bottom > second.top
    )
  }

  await expect.poll(() => getVisibleLabels().length).toBeGreaterThan(0)

  const labels = getVisibleLabels()
  const nodes = Array.from(root.querySelectorAll<HTMLElement>('.ui-graph-node'))

  expect(nodes).toHaveLength(dependencyGraphNodes.length)

  const edges = Array.from(root.querySelectorAll<SVGGElement>('.ui-graph-canvas__edge'))

  expect(edges.map((edge) => edge.dataset.edgeId)).toEqual(
    dependencyGraphEdges.map((edge) => edge.id),
  )

  expect(labels.length).toBeGreaterThanOrEqual(Math.ceil(dependencyGraphEdges.length / 2))

  for (const [index, label] of labels.entries()) {
    const bounds = label.getBoundingClientRect()

    expect(bounds.width).toBeGreaterThan(0)
    expect(bounds.height).toBeGreaterThan(0)

    for (const other of labels.slice(index + 1)) {
      expect(
        overlaps(bounds, other.getBoundingClientRect()),
        `${label.dataset.edgeId} overlaps ${other.dataset.edgeId}`,
      ).toBe(false)
    }

    for (const node of nodes) {
      expect(
        overlaps(bounds, node.getBoundingClientRect()),
        `${label.dataset.edgeId} overlaps ${node.dataset.nodeId}`,
      ).toBe(false)
    }
  }
})

it.each(['light', 'dark'])('applies keyboard panning in %s mode', async (theme) => {
  const root = document.createElement('div')
  const previous = document.documentElement.dataset.theme

  const app = createApp({
    render: () =>
      h(UiDependencyGraph, {
        nodes,
        edges: [],
        modelValue: null,
        label: 'Style dependency graph',
      }),
  })

  onTestFinished(() => {
    app.unmount()
    root.remove()

    if (previous === undefined) {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = previous
    }
  })

  document.documentElement.dataset.theme = theme
  document.body.append(root)
  app.mount(root)

  const canvas = root.querySelector<HTMLElement>('.ui-graph-canvas')
  const content = root.querySelector<HTMLElement>('.ui-graph-canvas__content')

  if (!canvas || !content) {
    throw new Error('Missing graph markup')
  }

  function readTransform(element: HTMLElement): DOMMatrix {
    return new DOMMatrix(getComputedStyle(element).transform)
  }

  await expect.poll(() => getComputedStyle(content).transform).not.toBe('none')

  const initial = readTransform(content)

  canvas.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'ArrowLeft',
      bubbles: true,
      cancelable: true,
    }),
  )

  await nextTick()

  await expect.poll(() => readTransform(content).e).toBeCloseTo(initial.e + 40)
  expect(readTransform(content).f).toBeCloseTo(initial.f)
  expect(readTransform(content).a).toBeCloseTo(initial.a)

  canvas.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    }),
  )

  await nextTick()

  await expect.poll(() => readTransform(content).e).toBeCloseTo(initial.e)
})

it.each(['light', 'dark'])('uses subtle list selection colors in %s mode', async (theme) => {
  const root = document.createElement('div')
  const previous = document.documentElement.dataset.theme

  const app = createApp({
    render: () =>
      h(UiDependencyGraph, {
        nodes,
        edges: [],
        modelValue: 'definition',
        label: 'Style dependency graph',
      }),
  })

  onTestFinished(() => {
    app.unmount()
    root.remove()

    if (previous === undefined) {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = previous
    }
  })

  document.documentElement.dataset.theme = theme
  document.body.append(root)
  app.mount(root)

  const list = root.querySelector<HTMLInputElement>('input[value="list"]')

  if (!list) {
    throw new Error('Missing list presentation control')
  }

  list.click()

  await nextTick()

  const selected = root.querySelector<HTMLButtonElement>(
    '.ui-graph-list__node[aria-pressed="true"]',
  )

  const label = selected?.querySelector<HTMLElement>('.ui-text')

  if (!selected || !label) {
    throw new Error('Missing selected list node')
  }

  const probe = document.createElement('div')

  probe.style.backgroundColor = 'var(--deansu-color-surface-active)'
  probe.style.color = 'var(--deansu-color-text)'
  probe.style.borderColor = 'var(--deansu-color-primary-text)'

  root.append(probe)

  const expected = getComputedStyle(probe)

  await expect.poll(() => getComputedStyle(selected).backgroundColor).toBe(expected.backgroundColor)

  expect(getComputedStyle(label).color).toBe(expected.color)
  expect(getComputedStyle(selected).borderTopColor).toBe(expected.borderTopColor)
})
