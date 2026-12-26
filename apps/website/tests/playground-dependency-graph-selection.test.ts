import { describe, expect, it } from 'vitest'
import type {
  PlaygroundDependencyGraph,
  PlaygroundGraphEdge,
  PlaygroundGraphNode,
} from '../src/playground/dependency-graph.js'
import { getPlaygroundGraphRelationships } from '../src/playground/dependency-graph-selection.js'

const definition: PlaygroundGraphNode = {
  id: 'definition',
  kind: 'class-definition',
  label: '.button',
}

const reference: PlaygroundGraphNode = {
  id: 'reference',
  kind: 'class-reference',
  label: '.button',
  referenceKind: 'static',
}

const symbol: PlaygroundGraphNode = {
  id: 'symbol',
  kind: 'class',
  label: '.button',
}

const defines: PlaygroundGraphEdge = {
  id: 'defines',
  kind: 'defines',
  source: definition.id,
  target: symbol.id,
}

const references: PlaygroundGraphEdge = {
  id: 'references',
  kind: 'references',
  source: reference.id,
  target: symbol.id,
}

const graph: PlaygroundDependencyGraph = {
  nodes: [definition, reference, symbol],
  edges: [defines, references],
}

describe('getPlaygroundGraphRelationships', () => {
  it('returns no relationships without a selection', () => {
    expect(getPlaygroundGraphRelationships(graph, null)).toEqual([])
  })

  it('returns no relationships for an unknown node', () => {
    expect(getPlaygroundGraphRelationships(graph, 'missing')).toEqual([])
  })

  it('handles an empty graph', () => {
    expect(getPlaygroundGraphRelationships({ nodes: [], edges: [] }, 'symbol')).toEqual([])
  })

  it('returns incoming definitions and references in graph order', () => {
    expect(getPlaygroundGraphRelationships(graph, symbol.id)).toEqual([
      { node: definition, edge: defines, direction: 'incoming' },
      { node: reference, edge: references, direction: 'incoming' },
    ])
  })

  it('returns outgoing relationships', () => {
    expect(getPlaygroundGraphRelationships(graph, definition.id)).toEqual([
      { node: symbol, edge: defines, direction: 'outgoing' },
    ])
  })

  it('excludes unrelated relationships', () => {
    expect(getPlaygroundGraphRelationships(graph, reference.id)).toEqual([
      { node: symbol, edge: references, direction: 'outgoing' },
    ])
  })

  it('handles isolated nodes', () => {
    expect(
      getPlaygroundGraphRelationships({ nodes: [definition], edges: [] }, definition.id),
    ).toEqual([])
  })

  it('ignores relationships with missing endpoints', () => {
    const edges: readonly PlaygroundGraphEdge[] = [
      { ...defines, target: 'missing' },
      { ...references, source: 'missing', target: definition.id },
    ]

    expect(getPlaygroundGraphRelationships({ nodes: graph.nodes, edges }, definition.id)).toEqual(
      [],
    )
  })

  it('returns self relationships only once', () => {
    const edge: PlaygroundGraphEdge = {
      id: 'self',
      kind: 'depends-on',
      source: definition.id,
      target: definition.id,
    }

    expect(
      getPlaygroundGraphRelationships({ nodes: [definition], edges: [edge] }, definition.id),
    ).toEqual([{ node: definition, edge, direction: 'self' }])
  })

  it('preserves dependency evidence and potential cycle metadata', () => {
    const edge: PlaygroundGraphEdge = {
      id: 'dependency',
      kind: 'depends-on',
      source: reference.id,
      target: definition.id,
      potentialCycle: true,
      evidence: {
        kind: 'inferred',
        reason: 'Potential dependency',
        locations: [],
      },
    }

    const relationships = getPlaygroundGraphRelationships(
      { nodes: graph.nodes, edges: [edge] },
      reference.id,
    )

    expect(relationships).toEqual([{ node: definition, edge, direction: 'outgoing' }])
    expect(relationships[0]?.edge).toBe(edge)
    expect(relationships[0]?.node).toBe(definition)
  })

  it.each(['first', 'second'])(
    'preserves undirected conflict evidence when selecting %s',
    (selectedId) => {
      const first: PlaygroundGraphNode = {
        id: 'first',
        kind: 'conflict-candidate',
        label: '.button — color: red',
      }

      const second: PlaygroundGraphNode = {
        id: 'second',
        kind: 'conflict-candidate',
        label: '.button — color: blue',
      }

      const edge: PlaygroundGraphEdge = {
        id: 'conflict',
        kind: 'potential-conflict',
        source: first.id,
        target: second.id,
        overlappingProperties: ['color'],
        evidence: {
          kind: 'inferred',
          reason: 'Potentially overlapping declarations',
          locations: [],
        },
      }

      expect(
        getPlaygroundGraphRelationships({ nodes: [first, second], edges: [edge] }, selectedId),
      ).toEqual([
        {
          node: selectedId === first.id ? second : first,
          edge,
          direction: 'undirected',
        },
      ])
    },
  )

  it('retains all relationships for a heavily referenced symbol', () => {
    const occurrences: PlaygroundGraphNode[] = Array.from({ length: 1500 }, (_, index) => ({
      id: 'reference-' + index,
      kind: 'class-reference',
      label: '.button',
    }))

    const edges: PlaygroundGraphEdge[] = occurrences.map((node) => ({
      id: 'edge-' + node.id,
      kind: 'references',
      source: node.id,
      target: symbol.id,
    }))

    const relationships = getPlaygroundGraphRelationships(
      { nodes: [symbol, ...occurrences], edges },
      symbol.id,
    )

    expect(relationships).toHaveLength(1500)
    expect(relationships.map(({ node }) => node)).toEqual(occurrences)
    expect(relationships.map(({ edge }) => edge)).toEqual(edges)
    expect(relationships.every(({ direction }) => direction === 'incoming')).toBe(true)
  })
})
