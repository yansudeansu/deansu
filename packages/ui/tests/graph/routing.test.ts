import { describe, expect, it } from 'vitest'
import type { GraphLayoutEdge, GraphLayoutNode } from '../../src/graph/layout.js'
import { createGraphEdgeRoute } from '../../src/graph/routing.js'

function createNode(id: string, x: number, y: number): GraphLayoutNode {
  return {
    node: { id, label: id },
    x,
    y,
    width: 100,
    height: 40,
  }
}

function connect(source: GraphLayoutNode, target: GraphLayoutNode): GraphLayoutEdge {
  return {
    edge: {
      id: `${source.node.id}-${target.node.id}`,
      source: source.node.id,
      target: target.node.id,
      label: 'Connects',
    },
    source,
    target,
  }
}

describe('createGraphEdgeRoute', () => {
  it('routes forward connections between facing node boundaries', () => {
    const source = createNode('a', 10, 10)
    const target = createNode('b', 170, 70)

    expect(createGraphEdgeRoute(connect(source, target))).toEqual({
      path: 'M 110 30 C 140 30 140 90 170 90',
      label: { x: 140, y: 60 },
      bounds: { x: 110, y: 30, width: 60, height: 60 },
    })
  })

  it('routes reverse connections between facing node boundaries', () => {
    const source = createNode('a', 170, 70)
    const target = createNode('b', 10, 10)

    expect(createGraphEdgeRoute(connect(source, target))).toEqual({
      path: 'M 170 90 C 140 90 140 30 110 30',
      label: { x: 140, y: 60 },
      bounds: { x: 110, y: 30, width: 60, height: 60 },
    })
  })

  it('routes horizontally aligned nodes along a straight curve', () => {
    const source = createNode('a', 10, 10)
    const target = createNode('b', 170, 10)

    expect(createGraphEdgeRoute(connect(source, target))).toEqual({
      path: 'M 110 30 C 140 30 140 30 170 30',
      label: { x: 140, y: 30 },
      bounds: { x: 110, y: 30, width: 60, height: 0 },
    })
  })

  it('routes downward same-column connections outside the nodes', () => {
    const source = createNode('a', 10, 10)
    const target = createNode('b', 10, 70)

    expect(createGraphEdgeRoute(connect(source, target))).toEqual({
      path: 'M 110 30 C 142 30 142 90 110 90',
      label: { x: 134, y: 60 },
      bounds: { x: 110, y: 30, width: 32, height: 60 },
    })
  })

  it('routes upward same-column connections outside the nodes', () => {
    const source = createNode('a', 10, 70)
    const target = createNode('b', 10, 10)

    expect(createGraphEdgeRoute(connect(source, target))).toEqual({
      path: 'M 110 90 C 142 90 142 30 110 30',
      label: { x: 134, y: 60 },
      bounds: { x: 110, y: 30, width: 32, height: 60 },
    })
  })

  it('routes self-loops between distinct points on the same node', () => {
    const node = createNode('a', 10, 10)

    expect(createGraphEdgeRoute(connect(node, node))).toEqual({
      path: 'M 110 20 C 130 10 130 50 110 40',
      label: { x: 125, y: 30 },
      bounds: { x: 110, y: 10, width: 20, height: 40 },
    })
  })

  it('identifies self-loops by node identity rather than object identity', () => {
    const source = createNode('a', 10, 10)
    const target = createNode('a', 10, 10)

    expect(source).not.toBe(target)

    expect(createGraphEdgeRoute(connect(source, target))).toEqual(
      createGraphEdgeRoute(connect(source, source)),
    )
  })

  it('produces deterministic geometry without mutating its inputs', () => {
    const source = Object.freeze(createNode('a', 10, 10))
    const target = Object.freeze(createNode('b', 170, 70))
    const connection = Object.freeze(connect(source, target))

    const first = createGraphEdgeRoute(connection)
    const second = createGraphEdgeRoute(connection)

    expect(first).toEqual(second)
    expect(source).toEqual(createNode('a', 10, 10))
    expect(target).toEqual(createNode('b', 170, 70))
  })

  it('keeps geometry independent of edge presentation metadata', () => {
    const source = createNode('a', 10, 10)
    const target = createNode('b', 170, 70)
    const connection = connect(source, target)

    const styledConnection: GraphLayoutEdge = {
      ...connection,
      edge: {
        ...connection.edge,
        label: 'Potential conflict',
        tone: 'warning',
        directed: false,
        dashed: true,
      },
    }

    expect(createGraphEdgeRoute(styledConnection)).toEqual(createGraphEdgeRoute(connection))
  })
})

describe('vertical graph routing', () => {
  it('routes downward between facing node boundaries', () => {
    const connection = connect(createNode('a', 10, 10), createNode('b', 170, 110))

    expect(createGraphEdgeRoute({ ...connection, direction: 'vertical' })).toEqual({
      path: 'M 60 50 C 60 80 220 80 220 110',
      label: { x: 140, y: 80 },
      bounds: { x: 60, y: 50, width: 160, height: 60 },
    })
  })

  it('routes upward between facing node boundaries', () => {
    const connection = connect(createNode('a', 170, 110), createNode('b', 10, 10))

    expect(createGraphEdgeRoute({ ...connection, direction: 'vertical' })).toEqual({
      path: 'M 220 110 C 220 80 60 80 60 50',
      label: { x: 140, y: 80 },
      bounds: { x: 60, y: 50, width: 160, height: 60 },
    })
  })

  it('routes rightward same-row connections beneath the nodes', () => {
    const connection = connect(createNode('a', 10, 10), createNode('b', 170, 10))

    expect(createGraphEdgeRoute({ ...connection, direction: 'vertical' })).toEqual({
      path: 'M 60 50 C 60 82 220 82 220 50',
      label: { x: 140, y: 74 },
      bounds: { x: 60, y: 50, width: 160, height: 32 },
    })
  })

  it('routes leftward same-row connections beneath the nodes', () => {
    const connection = connect(createNode('a', 170, 10), createNode('b', 10, 10))

    expect(createGraphEdgeRoute({ ...connection, direction: 'vertical' })).toEqual({
      path: 'M 220 50 C 220 82 60 82 60 50',
      label: { x: 140, y: 74 },
      bounds: { x: 60, y: 50, width: 160, height: 32 },
    })
  })

  it('preserves self-loops in vertical layouts', () => {
    const node = createNode('a', 10, 10)
    const connection = connect(node, node)

    expect(createGraphEdgeRoute({ ...connection, direction: 'vertical' })).toEqual(
      createGraphEdgeRoute(connection),
    )
  })
})
