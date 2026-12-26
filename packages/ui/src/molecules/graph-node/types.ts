import type { GraphLayoutNode } from '../../graph/layout.js'

export interface UiGraphNodeProps {
  readonly item: GraphLayoutNode
  readonly selected: boolean
  readonly muted: boolean
  readonly tabbable: boolean
  readonly disabled?: boolean
}
