import type { GraphLayoutNode } from './layout.js'
import type { UiGraphPoint } from './types.js'

export type GraphNavigationKey =
  'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End'

function getCenter(node: GraphLayoutNode): UiGraphPoint {
  return {
    x: node.x + node.width / 2,
    y: node.y + node.height / 2,
  }
}

function getDirectionalDistance(
  origin: UiGraphPoint,
  destination: UiGraphPoint,
  key: GraphNavigationKey,
): number | undefined {
  const x = destination.x - origin.x
  const y = destination.y - origin.y

  let primary: number
  let secondary: number

  switch (key) {
    case 'ArrowLeft':
      primary = -x
      secondary = y
      break
    case 'ArrowRight':
      primary = x
      secondary = y
      break
    case 'ArrowUp':
      primary = -y
      secondary = x
      break
    case 'ArrowDown':
      primary = y
      secondary = x
      break
    default:
      return undefined
  }

  if (primary <= 0) {
    return undefined
  }

  return Math.hypot(primary, secondary * 2)
}

export function findGraphNavigationTarget(
  nodes: readonly GraphLayoutNode[],
  currentId: string,
  key: GraphNavigationKey,
): GraphLayoutNode | undefined {
  if (key === 'Home') {
    return nodes[0]
  }

  if (key === 'End') {
    return nodes[nodes.length - 1]
  }

  const current = nodes.find((item) => item.node.id === currentId)

  if (!current) {
    return undefined
  }

  const origin = getCenter(current)

  let target: GraphLayoutNode | undefined
  let nearestDistance = Infinity

  for (const candidate of nodes) {
    if (candidate.node.id === currentId) {
      continue
    }

    const distance = getDirectionalDistance(origin, getCenter(candidate), key)

    if (distance !== undefined && distance < nearestDistance) {
      target = candidate
      nearestDistance = distance
    }
  }

  return target
}
