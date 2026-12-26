import type { UiGraphPoint, UiGraphSize, UiGraphViewport } from './types.js'

export interface GraphZoomLimits {
  readonly min: number
  readonly max: number
}

export interface GraphBounds extends UiGraphPoint, UiGraphSize {}

export const defaultGraphZoomLimits: GraphZoomLimits = {
  min: 0.1,
  max: 4,
}

export const defaultGraphViewport: UiGraphViewport = {
  x: 0,
  y: 0,
  scale: 1,
}

export function clampGraphScale(
  scale: number,
  limits: GraphZoomLimits = defaultGraphZoomLimits,
): number {
  return Math.min(limits.max, Math.max(limits.min, scale))
}

export function graphToScreen(point: UiGraphPoint, viewport: UiGraphViewport): UiGraphPoint {
  return {
    x: point.x * viewport.scale + viewport.x,
    y: point.y * viewport.scale + viewport.y,
  }
}

export function screenToGraph(point: UiGraphPoint, viewport: UiGraphViewport): UiGraphPoint {
  return {
    x: (point.x - viewport.x) / viewport.scale,
    y: (point.y - viewport.y) / viewport.scale,
  }
}

export function panGraphViewport(viewport: UiGraphViewport, delta: UiGraphPoint): UiGraphViewport {
  return {
    x: viewport.x + delta.x,
    y: viewport.y + delta.y,
    scale: viewport.scale,
  }
}

export function zoomGraphViewport(
  viewport: UiGraphViewport,
  scale: number,
  anchor: UiGraphPoint,
  limits: GraphZoomLimits = defaultGraphZoomLimits,
): UiGraphViewport {
  const nextScale = clampGraphScale(scale, limits)

  if (nextScale === viewport.scale) {
    return viewport
  }

  const point = screenToGraph(anchor, viewport)

  return {
    x: anchor.x - point.x * nextScale,
    y: anchor.y - point.y * nextScale,
    scale: nextScale,
  }
}

export function centerGraphViewport(
  viewport: UiGraphViewport,
  point: UiGraphPoint,
  size: UiGraphSize,
): UiGraphViewport {
  return {
    x: size.width / 2 - point.x * viewport.scale,
    y: size.height / 2 - point.y * viewport.scale,
    scale: viewport.scale,
  }
}

export function fitGraphViewport(
  bounds: GraphBounds,
  size: UiGraphSize,
  padding = 24,
  limits: GraphZoomLimits = defaultGraphZoomLimits,
): UiGraphViewport {
  if (bounds.width <= 0 || bounds.height <= 0 || size.width <= 0 || size.height <= 0) {
    return defaultGraphViewport
  }

  const availableWidth = Math.max(0, size.width - padding * 2)
  const availableHeight = Math.max(0, size.height - padding * 2)

  const scale = clampGraphScale(
    Math.min(availableWidth / bounds.width, availableHeight / bounds.height, 1),
    limits,
  )

  return centerGraphViewport(
    { x: 0, y: 0, scale },
    {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2,
    },
    size,
  )
}
