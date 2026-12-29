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

describe('vertical graph layout', () => {
  it('positions groups in rows without rotating nodes', () => {
    const layout = createGraphLayout(nodes, edges, {
      ...options,
      direction: 'vertical',
    })

    expect(layout.width).toBe(280)
    expect(layout.height).toBe(120)

    expect(
      layout.nodes.map(({ node, x, y, width, height }) => ({
        id: node.id,
        x,
        y,
        width,
        height,
      })),
    ).toEqual([
      { id: 'a', x: 10, y: 10, width: 100, height: 40 },
      { id: 'c', x: 170, y: 10, width: 100, height: 40 },
      { id: 'b', x: 10, y: 70, width: 100, height: 40 },
    ])

    expect(layout.edges.map(({ direction }) => direction)).toEqual(['vertical', 'vertical'])
  })
})

describe('automatic dependency layout', () => {
  const automaticNodes: readonly UiGraphNode[] = [
    { id: 'a', label: 'Alpha' },
    { id: 'b', label: 'Beta' },
    { id: 'c', label: 'Gamma' },
    { id: 'd', label: 'Delta' },
  ]

  function connect(source: string, target: string, id = `${source}-${target}`): UiGraphEdge {
    return { id, source, target, label: 'Connects' }
  }

  function positions(result: ReturnType<typeof createGraphLayout>) {
    return result.nodes.map(({ node, x, y }) => ({
      id: node.id,
      x,
      y,
    }))
  }

  it('orders dependency levels independently of input node order', () => {
    const result = createGraphLayout(
      [...automaticNodes].reverse(),
      [connect('a', 'b'), connect('b', 'c'), connect('c', 'd')],
      options,
    )

    expect(positions(result)).toEqual([
      { id: 'a', x: 10, y: 10 },
      { id: 'b', x: 170, y: 10 },
      { id: 'c', x: 330, y: 10 },
      { id: 'd', x: 490, y: 10 },
    ])
    expect(result.width).toBe(600)
    expect(result.height).toBe(60)
  })

  it('uses the longest dependency path for converging relationships', () => {
    const result = createGraphLayout(
      automaticNodes,
      [connect('a', 'd'), connect('a', 'b'), connect('b', 'c'), connect('c', 'd')],
      options,
    )

    expect(positions(result)).toEqual([
      { id: 'a', x: 10, y: 10 },
      { id: 'b', x: 170, y: 10 },
      { id: 'c', x: 330, y: 10 },
      { id: 'd', x: 490, y: 10 },
    ])
    expect(result.edges).toHaveLength(4)
  })

  it('keeps disconnected nodes at the initial dependency level', () => {
    const result = createGraphLayout(automaticNodes, [connect('a', 'b')], options)

    expect(positions(result)).toEqual([
      { id: 'a', x: 10, y: 10 },
      { id: 'c', x: 10, y: 70 },
      { id: 'd', x: 10, y: 130 },
      { id: 'b', x: 170, y: 10 },
    ])
  })

  it('preserves undirected edges and self-loops without deriving levels from them', () => {
    const relationships: readonly UiGraphEdge[] = [
      { ...connect('a', 'b'), directed: false },
      connect('c', 'c'),
    ]

    const result = createGraphLayout(automaticNodes, relationships, options)

    expect(result.nodes).toEqual(createGraphLayout(automaticNodes, [], options).nodes)
    expect(result.edges.map(({ edge }) => edge)).toEqual(relationships)
  })

  it('preserves cyclic relationships and distinct node positions', () => {
    const relationships = [
      connect('a', 'b'),
      connect('b', 'c'),
      connect('c', 'b'),
      connect('c', 'd'),
    ]

    const result = createGraphLayout(automaticNodes, relationships, options)

    expect(result.nodes).toHaveLength(4)
    expect(result.edges.map(({ edge }) => edge)).toEqual(relationships)
    expect(new Set(result.nodes.map(({ x, y }) => `${x}:${y}`)).size).toBe(4)
    expect(result).toEqual(createGraphLayout(automaticNodes, relationships, options))
  })

  it('ignores invalid endpoints without reserving their edge identifiers', () => {
    const valid = connect('a', 'b', 'shared')

    const result = createGraphLayout(
      automaticNodes,
      [connect('missing', 'b', 'shared'), connect('a', 'missing'), valid],
      options,
    )

    expect(result).toEqual(createGraphLayout(automaticNodes, [valid], options))
  })

  it('does not derive levels from a duplicate of an undirected edge', () => {
    const retained = {
      ...connect('a', 'b', 'shared'),
      directed: false,
    }

    const result = createGraphLayout(
      automaticNodes,
      [retained, connect('b', 'c', 'shared')],
      options,
    )

    expect(result).toEqual(createGraphLayout(automaticNodes, [retained], options))
  })

  it('does not derive levels from a duplicate of a self-loop', () => {
    const retained = connect('a', 'a', 'shared')

    const result = createGraphLayout(
      automaticNodes,
      [retained, connect('b', 'c', 'shared')],
      options,
    )

    expect(result).toEqual(createGraphLayout(automaticNodes, [retained], options))
  })

  it('places automatic dependency levels in rows for vertical layouts', () => {
    const result = createGraphLayout(
      automaticNodes,
      [connect('a', 'c'), connect('b', 'c'), connect('c', 'd')],
      { ...options, direction: 'vertical' },
    )

    expect(positions(result)).toEqual([
      { id: 'a', x: 10, y: 10 },
      { id: 'b', x: 170, y: 10 },
      { id: 'c', x: 10, y: 70 },
      { id: 'd', x: 10, y: 130 },
    ])
    expect(result.width).toBe(280)
    expect(result.height).toBe(180)
    expect(result.edges.map(({ direction }) => direction)).toEqual([
      'vertical',
      'vertical',
      'vertical',
    ])
  })
})
