import type { GraphLayoutEdge } from './layout.js'
import type { UiGraphPoint } from './types.js'
import type { GraphBounds } from './viewport.js'

export interface GraphEdgeRoute {
  readonly path: string
  readonly label: UiGraphPoint
  readonly bounds: GraphBounds
}

function cubicMidpoint(
  start: UiGraphPoint,
  first: UiGraphPoint,
  second: UiGraphPoint,
  end: UiGraphPoint,
): UiGraphPoint {
  return {
    x: (start.x + 3 * first.x + 3 * second.x + end.x) / 8,
    y: (start.y + 3 * first.y + 3 * second.y + end.y) / 8,
  }
}

function createCubicRoute(
  start: UiGraphPoint,
  first: UiGraphPoint,
  second: UiGraphPoint,
  end: UiGraphPoint,
): GraphEdgeRoute {
  const minX = Math.min(start.x, first.x, second.x, end.x)
  const minY = Math.min(start.y, first.y, second.y, end.y)
  const maxX = Math.max(start.x, first.x, second.x, end.x)
  const maxY = Math.max(start.y, first.y, second.y, end.y)

  return {
    path: `M ${start.x} ${start.y} C ${first.x} ${first.y} ${second.x} ${second.y} ${end.x} ${end.y}`,
    label: cubicMidpoint(start, first, second, end),
    bounds: {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    },
  }
}

export function createGraphEdgeRoute(connection: GraphLayoutEdge): GraphEdgeRoute {
  const { source, target } = connection

  const sourceCenterY = source.y + source.height / 2
  const targetCenterY = target.y + target.height / 2

  if (source.node.id === target.node.id) {
    const right = source.x + source.width
    const reach = source.height / 2

    return createCubicRoute(
      { x: right, y: source.y + source.height / 4 },
      { x: right + reach, y: source.y },
      { x: right + reach, y: source.y + source.height },
      { x: right, y: source.y + (source.height * 3) / 4 },
    )
  }

  if (connection.direction === 'vertical') {
    const sourceCenterX = source.x + source.width / 2
    const targetCenterX = target.x + target.width / 2

    if (source.y === target.y) {
      const sourceBottom = source.y + source.height
      const targetBottom = target.y + target.height
      const outside = Math.max(sourceBottom, targetBottom) + 32

      return createCubicRoute(
        { x: sourceCenterX, y: sourceBottom },
        { x: sourceCenterX, y: outside },
        { x: targetCenterX, y: outside },
        { x: targetCenterX, y: targetBottom },
      )
    }

    const forward = source.y < target.y

    const start: UiGraphPoint = {
      x: sourceCenterX,
      y: forward ? source.y + source.height : source.y,
    }

    const end: UiGraphPoint = {
      x: targetCenterX,
      y: forward ? target.y : target.y + target.height,
    }

    const middleY = (start.y + end.y) / 2

    return createCubicRoute(start, { x: start.x, y: middleY }, { x: end.x, y: middleY }, end)
  }

  if (source.x === target.x) {
    const sourceRight = source.x + source.width
    const targetRight = target.x + target.width
    const outside = Math.max(sourceRight, targetRight) + 32

    return createCubicRoute(
      { x: sourceRight, y: sourceCenterY },
      { x: outside, y: sourceCenterY },
      { x: outside, y: targetCenterY },
      { x: targetRight, y: targetCenterY },
    )
  }

  const forward = source.x < target.x

  const start: UiGraphPoint = {
    x: forward ? source.x + source.width : source.x,
    y: sourceCenterY,
  }

  const end: UiGraphPoint = {
    x: forward ? target.x : target.x + target.width,
    y: targetCenterY,
  }

  const middleX = (start.x + end.x) / 2

  return createCubicRoute(start, { x: middleX, y: start.y }, { x: middleX, y: end.y }, end)
}
