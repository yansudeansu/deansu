import type { GraphLayout } from '../../graph/layout.js'
import type { UiGraphViewport } from '../../graph/types.js'

export interface UiGraphCanvasProps {
  readonly layout: GraphLayout
  readonly viewport: UiGraphViewport
  readonly modelValue: string | null
  readonly label: string
  readonly disabled?: boolean
}
