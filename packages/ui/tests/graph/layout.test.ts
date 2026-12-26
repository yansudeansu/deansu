import { describe, expect, it } from 'vitest'
import { createGraphLayout, type GraphLayoutOptions } from '../../src/graph/layout.js'
import type { UiGraphEdge, UiGraphNode } from '../../src/graph/types.js'

const options: GraphLayoutOptions = {
  nodeWidth: 100,
  nodeHeight: 40,
  columnGap: 60,
  rowGap: 20,
  padding: 10,
}

const nodes: readonly UiGraphNode[] = [
  { id: 'a', label: 'Alpha', group: 'first' },
  { id: 'b', label: 'Beta', group: 'second' },
  { id: 'c', label: 'Gamma', group: 'first' },
]

const edges: readonly UiGraphEdge[] = [
  { id: 'ab', source: 'a', target: 'b', label: 'Connects' },
  { id: 'bc', source: 'b', target: 'c', label: 'Connects' },
]

describe('createGraphLayout', () => {
  it('returns an empty padded layout for an empty graph', () => {
    expect(createGraphLayout([], [], options)).toEqual({
      width: 20,
      height: 20,
      nodes: [],
      edges: [],
    })
  })

  it('positions a single node within the layout padding', () => {
    const node: UiGraphNode = { id: 'a', label: 'Alpha' }

    expect(createGraphLayout([node], [], options)).toEqual({
      width: 120,
      height: 60,
      nodes: [
        {
          node,
          x: 10,
          y: 10,
          width: 100,
          height: 40,
        },
      ],
      edges: [],
    })
  })

  it('groups nodes into columns in first-occurrence order', () => {
    const layout = createGraphLayout(nodes, edges, options)

    expect(layout.width).toBe(280)
    expect(layout.height).toBe(120)

    expect(
      layout.nodes.map(({ node, x, y }) => ({
        id: node.id,
        x,
        y,
      })),
    ).toEqual([
      { id: 'a', x: 10, y: 10 },
      { id: 'c', x: 10, y: 70 },
      { id: 'b', x: 170, y: 10 },
    ])
  })

  it('places ungrouped nodes in a shared column', () => {
    const layout = createGraphLayout(
      [
        { id: 'a', label: 'Alpha' },
        { id: 'b', label: 'Beta', group: 'named' },
        { id: 'c', label: 'Gamma' },
      ],
      [],
      options,
    )

    expect(
      layout.nodes.map(({ node, x, y }) => ({
        id: node.id,
        x,
        y,
      })),
    ).toEqual([
      { id: 'a', x: 10, y: 10 },
      { id: 'c', x: 10, y: 70 },
      { id: 'b', x: 170, y: 10 },
    ])
  })

  it('resolves edge endpoints to positioned nodes', () => {
    const layout = createGraphLayout(nodes, edges, options)

    expect(layout.edges).toHaveLength(2)

    expect(layout.edges[0]).toEqual({
      edge: edges[0],
      source: layout.nodes[0],
      target: layout.nodes[2],
    })

    expect(layout.edges[1]).toEqual({
      edge: edges[1],
      source: layout.nodes[2],
      target: layout.nodes[1],
    })
  })

  it('retains the first occurrence of duplicate node identities', () => {
    const layout = createGraphLayout(
      [...nodes, { id: 'a', label: 'Duplicate', group: 'third' }],
      edges,
      options,
    )

    expect(layout).toEqual(createGraphLayout(nodes, edges, options))
  })

  it('retains the first valid occurrence of duplicate edge identities', () => {
    const layout = createGraphLayout(
      nodes,
      [
        ...edges,
        {
          id: 'ab',
          source: 'b',
          target: 'a',
          label: 'Duplicate',
        },
      ],
      options,
    )

    expect(layout.edges.map(({ edge }) => edge)).toEqual(edges)
  })

  it('omits edges with missing endpoints', () => {
    const layout = createGraphLayout(
      nodes,
      [
        ...edges,
        {
          id: 'missing-source',
          source: 'missing',
          target: 'a',
          label: 'Invalid',
        },
        {
          id: 'missing-target',
          source: 'a',
          target: 'missing',
          label: 'Invalid',
        },
      ],
      options,
    )

    expect(layout.edges.map(({ edge }) => edge)).toEqual(edges)
  })

  it('preserves cycles and self-loops without changing node positions', () => {
    const cyclicEdges: readonly UiGraphEdge[] = [
      ...edges,
      { id: 'ca', source: 'c', target: 'a', label: 'Cycle' },
      { id: 'aa', source: 'a', target: 'a', label: 'Self-loop' },
    ]

    const layout = createGraphLayout(nodes, cyclicEdges, options)

    expect(layout.nodes).toEqual(createGraphLayout(nodes, [], options).nodes)

    expect(layout.edges.map(({ edge }) => edge)).toEqual(cyclicEdges)
    expect(layout.edges[3]?.source).toBe(layout.edges[3]?.target)
  })

  it('produces deterministic results without mutating its inputs', () => {
    const immutableNodes = Object.freeze(nodes.map((node) => Object.freeze({ ...node })))

    const immutableEdges = Object.freeze(edges.map((edge) => Object.freeze({ ...edge })))

    const first = createGraphLayout(immutableNodes, immutableEdges, options)

    const second = createGraphLayout(immutableNodes, immutableEdges, options)

    expect(first).toEqual(second)
    expect(immutableNodes).toEqual(nodes)
    expect(immutableEdges).toEqual(edges)
  })

  it('positions a representative large graph without overlapping nodes', () => {
    const count = 1500

    const largeNodes: readonly UiGraphNode[] = Array.from({ length: count }, (_, index) => ({
      id: `node-${index}`,
      label: `Node ${index}`,
      group: `group-${index % 3}`,
    }))

    const largeEdges: readonly UiGraphEdge[] = Array.from({ length: count - 1 }, (_, index) => ({
      id: `edge-${index}`,
      source: `node-${index}`,
      target: `node-${index + 1}`,
      label: 'Connects',
    }))

    const layout = createGraphLayout(largeNodes, largeEdges, options)

    expect(layout.nodes).toHaveLength(count)
    expect(layout.edges).toHaveLength(count - 1)
    expect(layout.width).toBe(440)
    expect(layout.height).toBe(30000)

    const positions = new Set(layout.nodes.map(({ x, y }) => `${x}:${y}`))

    expect(positions.size).toBe(count)

    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(options.padding)
      expect(node.y).toBeGreaterThanOrEqual(options.padding)
      expect(node.x + node.width).toBeLessThanOrEqual(layout.width - options.padding)
      expect(node.y + node.height).toBeLessThanOrEqual(layout.height - options.padding)
    }
  })
})
