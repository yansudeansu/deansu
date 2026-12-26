import { describe, expect, it } from 'vitest'
import { createGraphRelationshipIndex } from '../../src/graph/relationships.js'
import type { UiGraphEdge, UiGraphNode } from '../../src/graph/types.js'

const first: UiGraphNode = {
  id: 'first',
  label: 'First',
}

const second: UiGraphNode = {
  id: 'second',
  label: 'Second',
}

const third: UiGraphNode = {
  id: 'third',
  label: 'Third',
}

const edge: UiGraphEdge = {
  id: 'relationship',
  source: first.id,
  target: second.id,
  label: 'References',
}

describe('createGraphRelationshipIndex', () => {
  it('creates an empty index for an empty graph', () => {
    const index = createGraphRelationshipIndex([], [])

    expect(index.nodes).toEqual([])
    expect(index.nodesById.size).toBe(0)
    expect(index.relationshipsByNodeId.size).toBe(0)
  })

  it('indexes nodes in their original order', () => {
    const index = createGraphRelationshipIndex([second, first, third], [])

    expect(index.nodes).toEqual([second, first, third])
    expect(index.nodesById.get(first.id)).toBe(first)
    expect(index.nodesById.get(second.id)).toBe(second)
    expect(index.nodesById.get(third.id)).toBe(third)
  })

  it('includes isolated nodes with empty relationship lists', () => {
    const index = createGraphRelationshipIndex([first, second], [])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([])
    expect(index.relationshipsByNodeId.get(second.id)).toEqual([])
  })

  it('indexes directed relationships from both endpoints', () => {
    const index = createGraphRelationshipIndex([first, second], [edge])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([
      {
        edge,
        node: second,
        direction: 'outgoing',
      },
    ])

    expect(index.relationshipsByNodeId.get(second.id)).toEqual([
      {
        edge,
        node: first,
        direction: 'incoming',
      },
    ])
  })

  it('indexes explicitly directed relationships', () => {
    const directed = { ...edge, directed: true }

    const index = createGraphRelationshipIndex([first, second], [directed])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([
      {
        edge: directed,
        node: second,
        direction: 'outgoing',
      },
    ])
  })

  it('indexes undirected relationships equally at both endpoints', () => {
    const undirected = { ...edge, directed: false }

    const index = createGraphRelationshipIndex([first, second], [undirected])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([
      {
        edge: undirected,
        node: second,
        direction: 'undirected',
      },
    ])

    expect(index.relationshipsByNodeId.get(second.id)).toEqual([
      {
        edge: undirected,
        node: first,
        direction: 'undirected',
      },
    ])
  })

  it.each([true, false])('indexes a self relationship once with directed set to %s', (directed) => {
    const self = {
      ...edge,
      target: first.id,
      directed,
    }

    const index = createGraphRelationshipIndex([first], [self])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([
      {
        edge: self,
        node: first,
        direction: 'self',
      },
    ])
  })

  it('retains the first node with a duplicate identifier', () => {
    const duplicate = {
      ...first,
      label: 'Duplicate',
    }

    const index = createGraphRelationshipIndex([first, duplicate, second], [edge])

    expect(index.nodes).toEqual([first, second])
    expect(index.nodesById.get(first.id)).toBe(first)
    expect(index.relationshipsByNodeId.get(second.id)?.[0]?.node).toBe(first)
  })

  it('retains the first valid edge with a duplicate identifier', () => {
    const duplicate = {
      ...edge,
      target: third.id,
    }

    const index = createGraphRelationshipIndex([first, second, third], [edge, duplicate])

    expect(index.relationshipsByNodeId.get(first.id)).toHaveLength(1)
    expect(index.relationshipsByNodeId.get(second.id)).toHaveLength(1)
    expect(index.relationshipsByNodeId.get(third.id)).toEqual([])
  })

  it('ignores edges with missing endpoints', () => {
    const index = createGraphRelationshipIndex(
      [first],
      [
        edge,
        {
          ...edge,
          id: 'missing-source',
          source: 'missing',
          target: first.id,
        },
      ],
    )

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([])
    expect(index.relationshipsByNodeId.has('missing')).toBe(false)
  })

  it('does not reserve identifiers for invalid edges', () => {
    const invalid = {
      ...edge,
      target: 'missing',
    }

    const index = createGraphRelationshipIndex([first, second], [invalid, edge])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([
      {
        edge,
        node: second,
        direction: 'outgoing',
      },
    ])
  })

  it('preserves distinct relationships between the same endpoints', () => {
    const another = {
      ...edge,
      id: 'another',
      label: 'Depends on',
    }

    const index = createGraphRelationshipIndex([first, second], [edge, another])

    expect(
      index.relationshipsByNodeId.get(first.id)?.map((relationship) => relationship.edge),
    ).toEqual([edge, another])
  })

  it('preserves edge order and relationship metadata', () => {
    const conflict: UiGraphEdge = {
      id: 'conflict',
      source: third.id,
      target: first.id,
      label: 'Potential conflict',
      tone: 'warning',
      dashed: true,
      directed: false,
    }

    const index = createGraphRelationshipIndex([first, second, third], [conflict, edge])

    expect(index.relationshipsByNodeId.get(first.id)).toEqual([
      {
        edge: conflict,
        node: third,
        direction: 'undirected',
      },
      {
        edge,
        node: second,
        direction: 'outgoing',
      },
    ])
  })

  it('does not modify the supplied nodes or edges', () => {
    const frozenNodes = Object.freeze([Object.freeze({ ...first }), Object.freeze({ ...second })])

    const frozenEdges = Object.freeze([Object.freeze({ ...edge })])

    const index = createGraphRelationshipIndex(frozenNodes, frozenEdges)

    expect(index.nodes).toEqual(frozenNodes)
    expect(frozenEdges).toEqual([edge])
    expect(index.relationshipsByNodeId.get(first.id)?.[0]?.edge).toBe(frozenEdges[0])
  })

  it('indexes a representative large graph without duplicating edges', () => {
    const nodes: UiGraphNode[] = Array.from({ length: 1500 }, (_, index) => ({
      id: `node-${index}`,
      label: `Node ${index}`,
    }))

    const edges: UiGraphEdge[] = Array.from({ length: 1499 }, (_, index) => ({
      id: `edge-${index}`,
      source: `node-${index}`,
      target: `node-${index + 1}`,
      label: 'Depends on',
    }))

    const index = createGraphRelationshipIndex(nodes, edges)

    expect(index.nodes).toHaveLength(1500)
    expect(index.relationshipsByNodeId.size).toBe(1500)

    const relationshipCount = [...index.relationshipsByNodeId.values()].reduce(
      (count, relationships) => count + relationships.length,
      0,
    )

    expect(relationshipCount).toBe(2998)

    expect(index.relationshipsByNodeId.get('node-0')).toHaveLength(1)

    expect(index.relationshipsByNodeId.get('node-750')).toHaveLength(2)

    expect(index.relationshipsByNodeId.get('node-1499')).toHaveLength(1)
  })
})
