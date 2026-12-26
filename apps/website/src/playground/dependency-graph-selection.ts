import type {
  PlaygroundDependencyGraph,
  PlaygroundGraphEdge,
  PlaygroundGraphNode,
} from './dependency-graph.js'

export interface PlaygroundGraphRelationship {
  readonly node: PlaygroundGraphNode
  readonly edge: PlaygroundGraphEdge
  readonly direction: 'incoming' | 'outgoing' | 'undirected' | 'self'
}

export function getPlaygroundGraphRelationships(
  graph: PlaygroundDependencyGraph,
  selectedId: string | null,
): readonly PlaygroundGraphRelationship[] {
  if (selectedId === null) {
    return []
  }

  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))

  if (!nodes.has(selectedId)) {
    return []
  }

  const relationships: PlaygroundGraphRelationship[] = []

  for (const edge of graph.edges) {
    const outgoing = edge.source === selectedId
    const incoming = edge.target === selectedId

    if (!outgoing && !incoming) {
      continue
    }

    const node = nodes.get(outgoing ? edge.target : edge.source)

    if (!node) {
      continue
    }

    relationships.push({
      node,
      edge,
      direction:
        outgoing && incoming
          ? 'self'
          : edge.kind === 'potential-conflict'
            ? 'undirected'
            : outgoing
              ? 'outgoing'
              : 'incoming',
    })
  }

  return relationships
}
