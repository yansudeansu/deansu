import type { UiGraphEdge, UiGraphNode } from '../../graph/types.js'

export interface UiDependencyGraphProps {
  readonly nodes: readonly UiGraphNode[]
  readonly edges: readonly UiGraphEdge[]
  readonly modelValue: string | null
  readonly label: string
  readonly expandable?: boolean
  readonly expanded?: boolean
  readonly disabled?: boolean
  readonly emptyMessage?: string
}
