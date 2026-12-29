import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiGraphList from '../../src/molecules/graph-list/UiGraphList.vue'
import type { UiGraphListProps } from '../../src/molecules/graph-list/types.js'
import type { UiGraphEdge, UiGraphNode } from '../../src/graph/types.js'

const nodes: readonly UiGraphNode[] = [
  {
    id: 'definition',
    label: '.button',
    description: 'Class definition',
    tone: 'success',
  },
  {
    id: 'reference',
    label: '.button',
    description: 'Class reference',
    tone: 'information',
  },
  {
    id: 'symbol',
    label: '.button',
    description: 'Class symbol',
  },
  {
    id: 'isolated',
    label: 'Isolated node',
  },
]

const edges: readonly UiGraphEdge[] = [
  {
    id: 'defines',
    source: 'definition',
    target: 'symbol',
    label: 'Defines',
  },
  {
    id: 'references',
    source: 'reference',
    target: 'symbol',
    label: 'References',
  },
  {
    id: 'conflict',
    source: 'definition',
    target: 'reference',
    label: 'Potential conflict',
    tone: 'warning',
    directed: false,
  },
  {
    id: 'self',
    source: 'symbol',
    target: 'symbol',
    label: 'Depends on',
  },
]

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function createNodes(count: number): UiGraphNode[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `node-${index}`,
    label: `Node ${index}`,
  }))
}

function mountList(overrides: Partial<UiGraphListProps> = {}, acceptSelection = false) {
  const props = ref<UiGraphListProps>({
    nodes,
    edges,
    modelValue: null,
    label: 'Style dependency list',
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

  const container = document.createElement('div')
  const app = createApp({
    render: () =>
      h(UiGraphList, {
        ...props.value,
        'onUpdate:modelValue': onSelect,
      }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  function getSection(label: string): HTMLElement {
    const section = container.querySelector<HTMLElement>(`section[aria-label="${label}"]`)

    if (!section) {
      throw new Error(`Graph section was not rendered: ${label}`)
    }

    return section
  }

  function getButton(label: string, scope: ParentNode = container): HTMLButtonElement {
    const button = Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(
      (element) =>
        (element.getAttribute('aria-label') ?? element.textContent ?? '')
          .replace(/\s+/g, ' ')
          .trim() === label,
    )

    if (!button) {
      throw new Error(`Graph button was not rendered: ${label}`)
    }

    return button
  }

  function getNodeButton(id: string): HTMLButtonElement {
    const button = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-node-id]'),
    ).find((element) => element.dataset.nodeId === id)

    if (!button) {
      throw new Error(`Graph node was not rendered: ${id}`)
    }

    return button
  }

  function getVisibleNodeIds(): (string | undefined)[] {
    return Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-node-id]'),
      (element) => element.dataset.nodeId,
    )
  }

  function getRelationshipRows(): HTMLLIElement[] {
    return Array.from(getSection('Graph relationships').querySelectorAll<HTMLLIElement>('li'))
  }

  return {
    container,
    props,
    onSelect,
    getSection,
    getButton,
    getNodeButton,
    getVisibleNodeIds,
    getRelationshipRows,
  }
}

async function settleUpdates(): Promise<void> {
  await nextTick()
  await nextTick()
  await nextTick()
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiGraphList', () => {
  it('renders an accessible graph group', () => {
    const { container } = mountList()

    const group = container.querySelector('[role="group"][aria-label="Style dependency list"]')

    expect(group).not.toBeNull()
    expect(group?.getAttribute('aria-disabled')).toBe('false')
  })

  it('renders nodes in a semantic list', () => {
    const { getSection, getVisibleNodeIds } = mountList()

    const section = getSection('Graph nodes')

    expect(section.querySelectorAll('ul > li')).toHaveLength(4)
    expect(getVisibleNodeIds()).toEqual(['definition', 'reference', 'symbol', 'isolated'])
  })

  it('distinguishes nodes with identical labels through descriptions', () => {
    const { getNodeButton } = mountList()

    expect(getNodeButton('definition').getAttribute('aria-label')).toBe('.button Class definition')

    expect(getNodeButton('reference').getAttribute('aria-label')).toBe('.button Class reference')

    expect(getNodeButton('symbol').getAttribute('aria-label')).toBe('.button Class symbol')
  })

  it('preserves complete node labels', () => {
    const label = 'A very long declaration label without truncation'

    const { getNodeButton } = mountList({
      nodes: [{ id: 'long', label }],
      edges: [],
    })

    expect(getNodeButton('long').textContent?.trim()).toBe(label)
    expect(getNodeButton('long').getAttribute('aria-label')).toBe(label)
  })

  it('renders the default empty message', () => {
    const { container } = mountList({
      nodes: [],
      edges: [],
    })

    expect(container.textContent).toContain('No graph nodes available.')
    expect(container.querySelector('button')).toBeNull()
  })

  it('supports a custom empty message', () => {
    const { container } = mountList({
      nodes: [],
      edges: [],
      emptyMessage: 'Nothing to explore.',
    })

    expect(container.textContent).toContain('Nothing to explore.')
  })

  it('prompts for selection when no node is selected', () => {
    const { getSection } = mountList()

    expect(getSection('Graph relationships').textContent).toContain(
      'Select a node to explore its relationships.',
    )
  })

  it('handles a selected identifier that is not present', () => {
    const { getSection, container } = mountList({
      modelValue: 'missing',
    })

    expect(getSection('Graph relationships').textContent).toContain(
      'Select a node to explore its relationships.',
    )

    expect(container.querySelector('[aria-pressed="true"]')).toBeNull()
  })

  it('emits selection without modifying controlled state', () => {
    const { getNodeButton, props, onSelect } = mountList()

    getNodeButton('definition').click()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
    expect(props.value.modelValue).toBeNull()

    expect(getNodeButton('definition').getAttribute('aria-pressed')).toBe('false')
  })

  it('renders the controlled selected state', () => {
    const { getNodeButton } = mountList({
      modelValue: 'definition',
    })

    expect(getNodeButton('definition').getAttribute('aria-pressed')).toBe('true')

    expect(getNodeButton('reference').getAttribute('aria-pressed')).toBe('false')
  })

  it('updates selection when the parent accepts it', async () => {
    const { getNodeButton, props } = mountList({}, true)

    getNodeButton('reference').click()

    await settleUpdates()

    expect(props.value.modelValue).toBe('reference')

    expect(getNodeButton('reference').getAttribute('aria-pressed')).toBe('true')
  })

  it('renders outgoing and undirected relationships', () => {
    const { getRelationshipRows } = mountList({
      modelValue: 'definition',
    })

    const rows = getRelationshipRows()

    expect(rows).toHaveLength(2)
    expect(
      rows[0]?.closest('.ui-finding-section')?.querySelector('.ui-finding-section__header')
        ?.textContent,
    ).toContain('Outgoing')
    expect(rows[0]?.textContent).toContain('Defines')
    expect(rows[0]?.textContent).toContain('Class symbol')
    expect(
      rows[1]?.closest('.ui-finding-section')?.querySelector('.ui-finding-section__header')
        ?.textContent,
    ).toContain('Undirected')
    expect(rows[1]?.textContent).toContain('Potential conflict')
    expect(rows[1]?.textContent).toContain('Class reference')
  })

  it('renders incoming and self relationships', () => {
    const { getRelationshipRows } = mountList({
      modelValue: 'symbol',
    })

    const rows = getRelationshipRows()

    expect(rows).toHaveLength(3)
    expect(
      rows[0]?.closest('.ui-finding-section')?.querySelector('.ui-finding-section__header')
        ?.textContent,
    ).toContain('Incoming')
    expect(rows[0]?.textContent).toContain('Defines')
    expect(
      rows[1]?.closest('.ui-finding-section')?.querySelector('.ui-finding-section__header')
        ?.textContent,
    ).toContain('Incoming')
    expect(rows[1]?.textContent).toContain('References')
    expect(
      rows[2]?.closest('.ui-finding-section')?.querySelector('.ui-finding-section__header')
        ?.textContent,
    ).toContain('Self relationship')
    expect(rows[2]?.textContent).toContain('Depends on')
  })

  it('reports isolated nodes without relationships', () => {
    const { getSection, getRelationshipRows } = mountList({
      modelValue: 'isolated',
    })

    expect(getRelationshipRows()).toHaveLength(0)

    expect(getSection('Graph relationships').textContent).toContain(
      'This node has no relationships.',
    )
  })

  it('emits selection when following a relationship', () => {
    const { getSection, getButton, onSelect } = mountList({
      modelValue: 'definition',
    })

    getButton('.button Class symbol', getSection('Graph relationships')).click()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('symbol')
  })

  it('focuses the destination after following a relationship', async () => {
    const { getSection, getButton, getNodeButton } = mountList({ modelValue: 'definition' }, true)

    const button = getButton('.button Class symbol', getSection('Graph relationships'))

    button.focus()
    button.click()

    await settleUpdates()

    expect(document.activeElement).toBe(getNodeButton('symbol'))
  })

  it('does not move focus when the parent rejects navigation', async () => {
    const { getSection, getButton, props } = mountList({
      modelValue: 'definition',
    })

    const button = getButton('.button Class symbol', getSection('Graph relationships'))

    button.focus()
    button.click()

    await settleUpdates()

    expect(props.value.modelValue).toBe('definition')
    expect(document.activeElement).toBe(button)
  })

  it('emits a null selection when clearing selection', () => {
    const { getButton, onSelect } = mountList({
      modelValue: 'definition',
    })

    getButton('Clear selection').click()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('restores focus to the previous node after clearing selection', async () => {
    const { getButton, getNodeButton, props } = mountList({ modelValue: 'definition' }, true)

    getButton('Clear selection').click()

    await settleUpdates()

    expect(props.value.modelValue).toBeNull()
    expect(document.activeElement).toBe(getNodeButton('definition'))
  })

  it('preserves focus when the parent rejects clearing selection', async () => {
    const { getButton, props, onSelect } = mountList({
      modelValue: 'definition',
    })

    const button = getButton('Clear selection')

    button.focus()
    button.click()

    await settleUpdates()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
    expect(props.value.modelValue).toBe('definition')
    expect(document.activeElement).toBe(button)
  })

  it('does not focus a relationship destination when disabled during navigation', async () => {
    const { getSection, getButton, getNodeButton, props } = mountList(
      { modelValue: 'definition' },
      true,
    )

    getButton('.button Class symbol', getSection('Graph relationships')).click()

    props.value = { ...props.value, disabled: true }

    await settleUpdates()

    expect(props.value.modelValue).toBe('symbol')
    expect(getNodeButton('symbol').disabled).toBe(true)
    expect(document.activeElement).not.toBe(getNodeButton('symbol'))
  })

  it('does not restore node focus when disabled during selection clearing', async () => {
    const { getButton, getNodeButton, props } = mountList({ modelValue: 'definition' }, true)

    getButton('Clear selection').click()

    props.value = { ...props.value, disabled: true }

    await settleUpdates()

    expect(props.value.modelValue).toBeNull()
    expect(getNodeButton('definition').disabled).toBe(true)
    expect(document.activeElement).not.toBe(getNodeButton('definition'))
  })

  it('paginates the node directory', async () => {
    const { getVisibleNodeIds, getButton } = mountList({
      nodes: createNodes(45),
      edges: [],
    })

    expect(getVisibleNodeIds()).toHaveLength(20)
    expect(getVisibleNodeIds()[0]).toBe('node-0')

    getButton('Next node page').click()

    await nextTick()

    expect(getVisibleNodeIds()).toHaveLength(20)
    expect(getVisibleNodeIds()[0]).toBe('node-20')

    getButton('Next node page').click()

    await nextTick()

    expect(getVisibleNodeIds()).toHaveLength(5)
    expect(getVisibleNodeIds()[0]).toBe('node-40')
    expect(getButton('Next node page').disabled).toBe(true)

    getButton('Previous node page').click()

    await nextTick()

    expect(getVisibleNodeIds()[0]).toBe('node-20')
  })

  it('announces node pagination and disables the initial previous control', () => {
    const { getButton, container } = mountList({
      nodes: createNodes(45),
      edges: [],
    })

    expect(getButton('Previous node page').disabled).toBe(true)
    expect(getButton('Next node page').disabled).toBe(false)

    const pagination = container.querySelector('[aria-label="Node pagination"]')

    const announcement = pagination?.querySelector('[aria-live="polite"]')

    expect(announcement?.textContent?.trim()).toBe('Page 1 of 3')
    expect(announcement?.getAttribute('aria-atomic')).toBe('true')
  })

  it('reveals an initially selected node on a later page', () => {
    const { getVisibleNodeIds, getNodeButton } = mountList({
      nodes: createNodes(45),
      edges: [],
      modelValue: 'node-42',
    })

    expect(getVisibleNodeIds()[0]).toBe('node-40')

    expect(getNodeButton('node-42').getAttribute('aria-pressed')).toBe('true')
  })

  it('reveals external selection without stealing focus', async () => {
    const { props, getVisibleNodeIds, getButton } = mountList({
      nodes: createNodes(45),
      edges: [],
    })

    const button = getButton('Next node page')

    button.focus()

    props.value = {
      ...props.value,
      modelValue: 'node-25',
    }

    await settleUpdates()

    expect(getVisibleNodeIds()[0]).toBe('node-20')
    expect(document.activeElement).toBe(button)
  })

  it('allows manual pagination independently of selection', async () => {
    const { getButton, getVisibleNodeIds, props } = mountList({
      nodes: createNodes(45),
      edges: [],
      modelValue: 'node-0',
    })

    getButton('Next node page').click()

    await nextTick()

    expect(getVisibleNodeIds()[0]).toBe('node-20')
    expect(props.value.modelValue).toBe('node-0')
  })

  it('clamps node pagination when the graph shrinks', async () => {
    const { props, getButton, getVisibleNodeIds } = mountList({
      nodes: createNodes(45),
      edges: [],
    })

    getButton('Next node page').click()

    await nextTick()

    getButton('Next node page').click()

    await nextTick()

    props.value = {
      ...props.value,
      nodes: createNodes(5),
    }

    await settleUpdates()

    expect(getVisibleNodeIds()).toHaveLength(5)
    expect(getVisibleNodeIds()[0]).toBe('node-0')
  })

  it('reveals and focuses a relationship destination on another page', async () => {
    const { getSection, getButton, getNodeButton, getVisibleNodeIds } = mountList(
      {
        nodes: createNodes(45),
        edges: [
          {
            id: 'long-distance',
            source: 'node-0',
            target: 'node-42',
            label: 'Depends on',
          },
        ],
        modelValue: 'node-0',
      },
      true,
    )

    getButton('Node 42', getSection('Graph relationships')).click()

    await settleUpdates()

    expect(getVisibleNodeIds()[0]).toBe('node-40')
    expect(document.activeElement).toBe(getNodeButton('node-42'))
  })

  it('restores focus to a cleared node on another page', async () => {
    const { getButton, getNodeButton, getVisibleNodeIds } = mountList(
      {
        nodes: createNodes(45),
        edges: [],
        modelValue: 'node-42',
      },
      true,
    )

    getButton('Previous node page').click()

    await nextTick()

    expect(getVisibleNodeIds()[0]).toBe('node-20')

    getButton('Clear selection').click()

    await settleUpdates()

    expect(getVisibleNodeIds()[0]).toBe('node-40')
    expect(document.activeElement).toBe(getNodeButton('node-42'))
  })

  it('paginates highly connected nodes independently of the directory', async () => {
    const graphNodes = createNodes(46)

    const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
      id: `edge-${node.id}`,
      source: 'node-0',
      target: node.id,
      label: 'References',
    }))

    const { getButton, getRelationshipRows, getVisibleNodeIds } = mountList({
      nodes: graphNodes,
      edges: graphEdges,
      modelValue: 'node-0',
    })

    expect(getRelationshipRows()).toHaveLength(20)
    expect(getButton('Previous relationship page').disabled).toBe(true)

    getButton('Next relationship page').click()

    await nextTick()

    expect(getRelationshipRows()).toHaveLength(20)
    expect(getVisibleNodeIds()[0]).toBe('node-0')

    getButton('Next relationship page').click()

    await nextTick()

    expect(getRelationshipRows()).toHaveLength(5)
    expect(getButton('Next relationship page').disabled).toBe(true)

    getButton('Previous relationship page').click()

    await nextTick()

    expect(getRelationshipRows()).toHaveLength(20)
  })

  it('resets relationship pagination when selection changes', async () => {
    const graphNodes = createNodes(46)

    const graphEdges: UiGraphEdge[] = graphNodes.slice(2).flatMap((node) => [
      {
        id: `first-${node.id}`,
        source: 'node-0',
        target: node.id,
        label: 'References',
      },
      {
        id: `second-${node.id}`,
        source: 'node-1',
        target: node.id,
        label: 'Defines',
      },
    ])

    const { props, getButton, getRelationshipRows } = mountList({
      nodes: graphNodes,
      edges: graphEdges,
      modelValue: 'node-0',
    })

    getButton('Next relationship page').click()

    await nextTick()

    props.value = {
      ...props.value,
      modelValue: 'node-1',
    }

    await settleUpdates()

    expect(getButton('Previous relationship page').disabled).toBe(true)
    expect(getRelationshipRows()[0]?.textContent).toContain('Defines')
    expect(getRelationshipRows()[0]?.textContent).toContain('Node 2')
  })

  it('clamps relationship pagination when edges are removed', async () => {
    const graphNodes = createNodes(46)

    const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
      id: `edge-${node.id}`,
      source: 'node-0',
      target: node.id,
      label: 'References',
    }))

    const { props, getButton, getRelationshipRows } = mountList({
      nodes: graphNodes,
      edges: graphEdges,
      modelValue: 'node-0',
    })

    getButton('Next relationship page').click()

    await nextTick()

    props.value = {
      ...props.value,
      edges: graphEdges.slice(0, 3),
    }

    await settleUpdates()

    expect(getRelationshipRows()).toHaveLength(3)
  })

  it('updates relationships when the graph changes', async () => {
    const { props, getRelationshipRows } = mountList({
      modelValue: 'definition',
    })

    expect(getRelationshipRows()).toHaveLength(2)

    props.value = {
      ...props.value,
      edges: [],
    }

    await settleUpdates()

    expect(getRelationshipRows()).toHaveLength(0)
  })

  it('disables every interactive control when disabled', () => {
    const graphNodes = createNodes(46)

    const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
      id: `edge-${node.id}`,
      source: 'node-0',
      target: node.id,
      label: 'References',
    }))

    const { container, onSelect } = mountList({
      nodes: graphNodes,
      edges: graphEdges,
      modelValue: 'node-0',
      disabled: true,
    })

    const buttons = container.querySelectorAll<HTMLButtonElement>('button')

    expect(buttons.length).toBeGreaterThan(0)

    for (const button of buttons) {
      expect(button.disabled).toBe(true)
      button.click()
    }

    expect(onSelect).not.toHaveBeenCalled()
  })

  it('restores interaction after being enabled', async () => {
    const { props, getNodeButton, onSelect } = mountList({
      disabled: true,
    })

    props.value = {
      ...props.value,
      disabled: false,
    }

    await settleUpdates()

    const button = getNodeButton('definition')

    expect(button.disabled).toBe(false)

    button.click()

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('definition')
  })

  it('bounds rendered rows for a representative large graph', () => {
    const graphNodes = createNodes(1500)

    const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
      id: `edge-${node.id}`,
      source: 'node-0',
      target: node.id,
      label: 'References',
    }))

    const { getVisibleNodeIds, getRelationshipRows, container } = mountList({
      nodes: graphNodes,
      edges: graphEdges,
      modelValue: 'node-0',
    })

    expect(getVisibleNodeIds()).toHaveLength(20)
    expect(getRelationshipRows()).toHaveLength(20)
    expect(container.querySelectorAll('li')).toHaveLength(40)
    expect(container.textContent).toContain('Page 1 of 75')
  })
})

describe('UiGraphList pagination focus', () => {
  it.each(['node', 'relationship'] as const)(
    'preserves focus moved elsewhere during %s pagination updates',
    async (kind) => {
      const graphNodes = createNodes(22)

      const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
        id: `edge-${node.id}`,
        source: 'node-0',
        target: node.id,
        label: 'References',
      }))

      const { container, getButton, props, onSelect } = mountList({
        nodes: graphNodes,
        edges: graphEdges,
        modelValue: 'node-0',
      })

      const outsideButton = document.createElement('button')
      outsideButton.textContent = 'Outside graph'
      container.append(outsideButton)

      const next = getButton(`Next ${kind} page`)
      const previous = getButton(`Previous ${kind} page`)

      next.focus()
      expect(document.activeElement).toBe(next)

      next.click()

      outsideButton.focus()
      expect(document.activeElement).toBe(outsideButton)

      await settleUpdates()

      expect(next.disabled).toBe(true)
      expect(previous.disabled).toBe(false)
      expect(document.activeElement).toBe(outsideButton)
      expect(props.value.modelValue).toBe('node-0')
      expect(onSelect).not.toHaveBeenCalled()
    },
  )

  it.each(['node', 'relationship'] as const)(
    'does not restore %s pagination focus when disabled during an update',
    async (kind) => {
      const graphNodes = createNodes(22)

      const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
        id: `edge-${node.id}`,
        source: 'node-0',
        target: node.id,
        label: 'References',
      }))

      const { getButton, props, onSelect } = mountList({
        nodes: graphNodes,
        edges: graphEdges,
        modelValue: 'node-0',
      })

      const next = getButton(`Next ${kind} page`)
      const previous = getButton(`Previous ${kind} page`)

      next.focus()
      expect(document.activeElement).toBe(next)

      next.click()

      props.value = {
        ...props.value,
        disabled: true,
      }

      await settleUpdates()

      expect(next.disabled).toBe(true)
      expect(previous.disabled).toBe(true)
      expect(document.activeElement).not.toBe(previous)
      expect(props.value.modelValue).toBe('node-0')
      expect(onSelect).not.toHaveBeenCalled()

      props.value = {
        ...props.value,
        disabled: false,
      }

      await settleUpdates()

      expect(next.disabled).toBe(true)
      expect(previous.disabled).toBe(false)
    },
  )

  it.each(['node', 'relationship'] as const)(
    'preserves keyboard focus at %s pagination boundaries',
    async (kind) => {
      const graphNodes = createNodes(46)

      const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
        id: `edge-${node.id}`,
        source: 'node-0',
        target: node.id,
        label: 'References',
      }))

      const { getButton } = mountList({
        nodes: graphNodes,
        edges: graphEdges,
        modelValue: 'node-0',
      })

      const next = getButton(`Next ${kind} page`)
      const previous = getButton(`Previous ${kind} page`)

      next.focus()
      next.click()

      await settleUpdates()

      expect(document.activeElement).toBe(next)
      expect(next.disabled).toBe(false)

      next.click()

      await settleUpdates()

      expect(next.disabled).toBe(true)
      expect(document.activeElement).toBe(previous)

      previous.click()

      await settleUpdates()

      expect(document.activeElement).toBe(previous)
      expect(previous.disabled).toBe(false)

      previous.click()

      await settleUpdates()

      expect(previous.disabled).toBe(true)
      expect(document.activeElement).toBe(next)
    },
  )

  it('does not steal focus during pagination without a focused control', async () => {
    const { getButton, getNodeButton } = mountList({
      nodes: createNodes(21),
      edges: [],
    })

    const next = getButton('Next node page')
    const previous = getButton('Previous node page')
    const node = getNodeButton('node-0')

    node.focus()
    next.click()

    await settleUpdates()

    expect(next.disabled).toBe(true)
    expect(document.activeElement).not.toBe(previous)
  })
})

describe('UiGraphList reactive focus continuity', () => {
  it('preserves unrelated focus during accepted relationship navigation', async () => {
    const { container, getSection, getButton, props, onSelect } = mountList(
      { modelValue: 'definition' },
      true,
    )

    const outside = document.createElement('button')
    container.append(outside)

    const relationship = getButton('.button Class symbol', getSection('Graph relationships'))

    relationship.focus()
    relationship.click()
    outside.focus()

    await settleUpdates()

    expect(props.value.modelValue).toBe('symbol')
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('symbol')
    expect(document.activeElement).toBe(outside)
  })

  it('preserves unrelated focus during accepted selection clearing', async () => {
    const { container, getButton, props, onSelect } = mountList({ modelValue: 'definition' }, true)

    const outside = document.createElement('button')
    container.append(outside)

    const clear = getButton('Clear selection')

    clear.focus()
    clear.click()
    outside.focus()

    await settleUpdates()

    expect(props.value.modelValue).toBeNull()
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
    expect(document.activeElement).toBe(outside)
  })

  it('restores focus to a surviving selected node when a focused directory node is removed', async () => {
    const { props, getNodeButton, onSelect } = mountList({
      modelValue: 'definition',
    })

    getNodeButton('reference').focus()

    props.value = {
      ...props.value,
      nodes: nodes.filter((node) => node.id !== 'reference'),
    }

    await settleUpdates()

    expect(document.activeElement).toBe(getNodeButton('definition'))
    expect(props.value.modelValue).toBe('definition')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('restores directory focus when reactive updates remove node pagination', async () => {
    const { props, getButton, getNodeButton, onSelect } = mountList({
      nodes: createNodes(45),
      edges: [],
    })

    const next = getButton('Next node page')

    next.focus()

    props.value = {
      ...props.value,
      nodes: createNodes(5),
    }

    await settleUpdates()

    expect(next.isConnected).toBe(false)
    expect(document.activeElement).toBe(getNodeButton('node-0'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('restores relationship focus when reactive updates remove relationship pagination', async () => {
    const graphNodes = createNodes(25)

    const graphEdges: UiGraphEdge[] = graphNodes.slice(1).map((node) => ({
      id: `edge-${node.id}`,
      source: 'node-0',
      target: node.id,
      label: 'References',
    }))

    const { props, getButton, onSelect } = mountList({
      nodes: graphNodes,
      edges: graphEdges,
      modelValue: 'node-0',
    })

    const next = getButton('Next relationship page')

    next.focus()

    props.value = {
      ...props.value,
      edges: graphEdges.slice(0, 3),
    }

    await settleUpdates()

    expect(next.isConnected).toBe(false)
    expect(document.activeElement).toBe(getButton('Clear selection'))
    expect(props.value.modelValue).toBe('node-0')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when reactive updates remove pagination', async () => {
    const { container, props, getButton, onSelect } = mountList({
      nodes: createNodes(45),
      edges: [],
    })

    const outside = document.createElement('button')
    container.append(outside)

    getButton('Next node page').focus()
    outside.focus()

    props.value = {
      ...props.value,
      nodes: createNodes(5),
    }

    await settleUpdates()

    expect(document.activeElement).toBe(outside)
    expect(onSelect).not.toHaveBeenCalled()
  })
})
