import type { UiGraphEdge, UiGraphPoint } from '../../graph/types.js'

export interface UiGraphEdgeLabelProps {
  readonly edge: UiGraphEdge
  readonly position: UiGraphPoint
  readonly muted: boolean
  readonly visible?: boolean
}
