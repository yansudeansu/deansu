import type { UiGraphPoint, UiGraphSize } from './types.js'
import { expandGraphBounds, intersectsGraphBounds } from './visibility.js'
import type { GraphBounds } from './viewport.js'

export interface GraphLabelCandidate {
  readonly id: string
  readonly anchor: UiGraphPoint
  readonly size: UiGraphSize
}

export interface GraphLabelPlacement {
  readonly id: string
  readonly position: UiGraphPoint
  readonly bounds: GraphBounds
}

export function placeGraphLabels(
  candidates: readonly GraphLabelCandidate[],
  obstacles: readonly GraphBounds[],
  padding = 4,
): readonly GraphLabelPlacement[] {
  const occupied = obstacles.map((bounds) => expandGraphBounds(bounds, padding))
  const placements: GraphLabelPlacement[] = []

  for (const candidate of candidates) {
    const { anchor, size } = candidate

    if (
      !Number.isFinite(anchor.x) ||
      !Number.isFinite(anchor.y) ||
      !Number.isFinite(size.width) ||
      !Number.isFinite(size.height) ||
      size.width <= 0 ||
      size.height <= 0
    ) {
      continue
    }

    const horizontal = size.width / 2 + padding * 2
    const vertical = size.height + padding * 2

    const offsets: readonly UiGraphPoint[] = [
      { x: 0, y: 0 },
      { x: 0, y: -vertical },
      { x: 0, y: vertical },
      { x: -horizontal, y: 0 },
      { x: horizontal, y: 0 },
      { x: -horizontal, y: -vertical },
      { x: horizontal, y: -vertical },
      { x: -horizontal, y: vertical },
      { x: horizontal, y: vertical },
    ]

    for (const offset of offsets) {
      const position = {
        x: anchor.x + offset.x,
        y: anchor.y + offset.y,
      }

      const bounds: GraphBounds = {
        x: position.x - size.width / 2,
        y: position.y - size.height,
        width: size.width,
        height: size.height,
      }

      if (occupied.some((obstacle) => intersectsGraphBounds(bounds, obstacle))) {
        continue
      }

      placements.push({
        id: candidate.id,
        position,
        bounds,
      })

      occupied.push(expandGraphBounds(bounds, padding))

      break
    }
  }

  return placements
}
