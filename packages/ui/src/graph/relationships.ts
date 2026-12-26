import type { UiGraphEdge, UiGraphNode } from './types.js'

export type GraphRelationshipDirection = 'incoming' | 'outgoing' | 'undirected' | 'self'

export interface GraphRelationship {
  readonly edge: UiGraphEdge
  readonly node: UiGraphNode
  readonly direction: GraphRelationshipDirection
}

export interface GraphRelationshipIndex {
  readonly nodes: readonly UiGraphNode[]
  readonly nodesById: ReadonlyMap<string, UiGraphNode>
  readonly relationshipsByNodeId: ReadonlyMap<string, readonly GraphRelationship[]>
}

export function createGraphRelationshipIndex(
  nodes: readonly UiGraphNode[],
  edges: readonly UiGraphEdge[],
): GraphRelationshipIndex {
  const nodesById = new Map<string, UiGraphNode>()
  const relationshipsByNodeId = new Map<string, GraphRelationship[]>()
  const edgeIds = new Set<string>()

  for (const node of nodes) {
    if (nodesById.has(node.id)) {
      continue
    }

    nodesById.set(node.id, node)
    relationshipsByNodeId.set(node.id, [])
  }

  for (const edge of edges) {
    if (edgeIds.has(edge.id)) {
      continue
    }

    const source = nodesById.get(edge.source)
    const target = nodesById.get(edge.target)

    if (!source || !target) {
      continue
    }

    edgeIds.add(edge.id)

    if (source.id === target.id) {
      relationshipsByNodeId.get(source.id)?.push({
        edge,
        node: source,
        direction: 'self',
      })

      continue
    }

    const directed = edge.directed !== false

    relationshipsByNodeId.get(source.id)?.push({
      edge,
      node: target,
      direction: directed ? 'outgoing' : 'undirected',
    })

    relationshipsByNodeId.get(target.id)?.push({
      edge,
      node: source,
      direction: directed ? 'incoming' : 'undirected',
    })
  }

  return {
    nodes: [...nodesById.values()],
    nodesById,
    relationshipsByNodeId,
  }
}
