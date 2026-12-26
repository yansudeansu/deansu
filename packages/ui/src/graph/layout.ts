import type { UiGraphEdge, UiGraphNode, UiGraphPoint, UiGraphSize } from './types.js'

export interface GraphLayoutOptions {
  readonly nodeWidth: number
  readonly nodeHeight: number
  readonly columnGap: number
  readonly rowGap: number
  readonly padding: number
}

export interface GraphLayoutNode extends UiGraphPoint, UiGraphSize {
  readonly node: UiGraphNode
}

export interface GraphLayoutEdge {
  readonly edge: UiGraphEdge
  readonly source: GraphLayoutNode
  readonly target: GraphLayoutNode
}

export interface GraphLayout extends UiGraphSize {
  readonly nodes: readonly GraphLayoutNode[]
  readonly edges: readonly GraphLayoutEdge[]
}

export const defaultGraphLayoutOptions: GraphLayoutOptions = {
  nodeWidth: 176,
  nodeHeight: 56,
  columnGap: 96,
  rowGap: 24,
  padding: 24,
}

export function createGraphLayout(
  nodes: readonly UiGraphNode[],
  edges: readonly UiGraphEdge[],
  options: GraphLayoutOptions = defaultGraphLayoutOptions,
): GraphLayout {
  const { nodeWidth, nodeHeight, columnGap, rowGap, padding } = options

  const groups = new Map<string | undefined, UiGraphNode[]>()
  const seen = new Set<string>()

  for (const node of nodes) {
    if (seen.has(node.id)) {
      continue
    }

    seen.add(node.id)

    const group = groups.get(node.group)

    if (group) {
      group.push(node)
    } else {
      groups.set(node.group, [node])
    }
  }

  const positioned: GraphLayoutNode[] = []
  const byId = new Map<string, GraphLayoutNode>()

  let column = 0
  let maxRows = 0

  for (const group of groups.values()) {
    maxRows = Math.max(maxRows, group.length)

    for (const [row, node] of group.entries()) {
      const item: GraphLayoutNode = {
        node,
        x: padding + column * (nodeWidth + columnGap),
        y: padding + row * (nodeHeight + rowGap),
        width: nodeWidth,
        height: nodeHeight,
      }

      positioned.push(item)
      byId.set(node.id, item)
    }

    column += 1
  }

  const connections: GraphLayoutEdge[] = []
  const seenEdges = new Set<string>()

  for (const edge of edges) {
    if (seenEdges.has(edge.id)) {
      continue
    }

    const source = byId.get(edge.source)
    const target = byId.get(edge.target)

    if (!source || !target) {
      continue
    }

    seenEdges.add(edge.id)

    connections.push({
      edge,
      source,
      target,
    })
  }

  return {
    width: padding * 2 + column * nodeWidth + Math.max(0, column - 1) * columnGap,
    height: padding * 2 + maxRows * nodeHeight + Math.max(0, maxRows - 1) * rowGap,
    nodes: positioned,
    edges: connections,
  }
}
