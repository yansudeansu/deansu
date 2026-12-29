import type { UiGraphEdge, UiGraphNode, UiGraphPoint, UiGraphSize } from './types.js'

export type GraphLayoutDirection = 'horizontal' | 'vertical'

export interface GraphLayoutOptions {
  readonly direction?: GraphLayoutDirection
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
  readonly direction?: GraphLayoutDirection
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

function deriveDependencyLevels(
  nodes: readonly UiGraphNode[],
  edges: readonly UiGraphEdge[],
): ReadonlyMap<string, number> {
  const levels = new Map<string, number>()
  const incoming = new Map<string, number>()
  const outgoing = new Map<string, string[]>()

  for (const node of nodes) {
    levels.set(node.id, 0)
    incoming.set(node.id, 0)
    outgoing.set(node.id, [])
  }

  const seenEdges = new Set<string>()

  for (const edge of edges) {
    const targets = outgoing.get(edge.source)
    const count = incoming.get(edge.target)

    if (!targets || count === undefined || seenEdges.has(edge.id)) {
      continue
    }

    seenEdges.add(edge.id)

    if (edge.source === edge.target || edge.directed === false) {
      continue
    }

    targets.push(edge.target)
    incoming.set(edge.target, count + 1)
  }

  const queue = [...incoming.entries()].filter(([, count]) => count === 0).map(([id]) => id)

  for (const id of queue) {
    const level = levels.get(id) ?? 0

    for (const target of outgoing.get(id) ?? []) {
      levels.set(target, Math.max(levels.get(target) ?? 0, level + 1))

      const remaining = (incoming.get(target) ?? 0) - 1
      incoming.set(target, remaining)

      if (remaining === 0) {
        queue.push(target)
      }
    }
  }

  return levels
}

export function createGraphLayout(
  nodes: readonly UiGraphNode[],
  edges: readonly UiGraphEdge[],
  options: GraphLayoutOptions = defaultGraphLayoutOptions,
): GraphLayout {
  const { nodeWidth, nodeHeight, columnGap, rowGap, padding } = options

  const vertical = options.direction === 'vertical'

  const automaticGroups = nodes.every((node) => node.group === undefined)
  const levels = automaticGroups ? deriveDependencyLevels(nodes, edges) : new Map<string, number>()

  const groups = new Map<string | number | undefined, UiGraphNode[]>()
  const seen = new Set<string>()

  for (const node of nodes) {
    if (seen.has(node.id)) {
      continue
    }

    seen.add(node.id)

    const key = automaticGroups ? (levels.get(node.id) ?? 0) : node.group
    const group = groups.get(key)

    if (group) {
      group.push(node)
    } else {
      groups.set(key, [node])
    }
  }

  const positioned: GraphLayoutNode[] = []
  const byId = new Map<string, GraphLayoutNode>()

  let column = 0
  let maxRows = 0

  const orderedGroups = automaticGroups
    ? [...groups.entries()]
        .sort(([first], [second]) => Number(first) - Number(second))
        .map(([, group]) => group)
    : [...groups.values()]

  for (const group of orderedGroups) {
    maxRows = Math.max(maxRows, group.length)

    for (const [row, node] of group.entries()) {
      const item: GraphLayoutNode = {
        node,
        x: padding + (vertical ? row : column) * (nodeWidth + columnGap),
        y: padding + (vertical ? column : row) * (nodeHeight + rowGap),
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
      ...(vertical ? { direction: 'vertical' as const } : {}),
      edge,
      source,
      target,
    })
  }

  const columns = vertical ? maxRows : column
  const rows = vertical ? column : maxRows

  return {
    width: padding * 2 + columns * nodeWidth + Math.max(0, columns - 1) * columnGap,
    height: padding * 2 + rows * nodeHeight + Math.max(0, rows - 1) * rowGap,
    nodes: positioned,
    edges: connections,
  }
}
