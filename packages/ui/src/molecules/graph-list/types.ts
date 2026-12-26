import type { UiGraphEdge, UiGraphNode } from '../../graph/types.js'

export interface UiGraphListProps {
  readonly nodes: readonly UiGraphNode[]
  readonly edges: readonly UiGraphEdge[]
  readonly modelValue: string | null
  readonly label: string
  readonly disabled?: boolean
  readonly emptyMessage?: string
}
