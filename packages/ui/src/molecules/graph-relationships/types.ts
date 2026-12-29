import type { UiGraphEdge, UiGraphNode } from '../../graph/types.js'

export interface UiGraphRelationshipsProps {
  readonly nodes: readonly UiGraphNode[]
  readonly edges: readonly UiGraphEdge[]
  readonly modelValue: string | null
  readonly disabled?: boolean
}
