import type { UiGraphSize, UiGraphViewport } from './types.js'
import { screenToGraph } from './viewport.js'
import type { GraphBounds } from './viewport.js'

export function getGraphVisibleBounds(
  viewport: UiGraphViewport,
  size: UiGraphSize,
  overscan = 0,
): GraphBounds | undefined {
  if (
    !Number.isFinite(size.width) ||
    !Number.isFinite(size.height) ||
    !Number.isFinite(viewport.x) ||
    !Number.isFinite(viewport.y) ||
    !Number.isFinite(viewport.scale) ||
    !Number.isFinite(overscan) ||
    size.width <= 0 ||
    size.height <= 0 ||
    viewport.scale <= 0
  ) {
    return undefined
  }

  const margin = Math.max(0, overscan)

  const start = screenToGraph({ x: -margin, y: -margin }, viewport)

  const end = screenToGraph(
    {
      x: size.width + margin,
      y: size.height + margin,
    },
    viewport,
  )

  return {
    x: start.x === 0 ? 0 : start.x,
    y: start.y === 0 ? 0 : start.y,
    width: end.x - start.x,
    height: end.y - start.y,
  }
}

export function expandGraphBounds(bounds: GraphBounds, padding: number): GraphBounds {
  const margin = Math.max(0, padding)

  return {
    x: bounds.x - margin,
    y: bounds.y - margin,
    width: bounds.width + margin * 2,
    height: bounds.height + margin * 2,
  }
}

export function intersectsGraphBounds(first: GraphBounds, second: GraphBounds): boolean {
  return (
    first.x <= second.x + second.width &&
    first.x + first.width >= second.x &&
    first.y <= second.y + second.height &&
    first.y + first.height >= second.y
  )
}
