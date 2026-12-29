import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import type { UiSeverity } from '../../atoms/severity-indicator/types.js'
import type { UiDiagnosticItemProps } from '../../molecules/diagnostic-item/types.js'

export interface UiDiagnosticSource {
  readonly documentUri: string
  readonly label: string
  readonly start?: number
  readonly end?: number
}

export interface UiDiagnostic extends UiDiagnosticItemProps {
  readonly id: string
  readonly source?: UiDiagnosticSource
  readonly relatedLocations?: readonly UiDiagnosticSource[]
}

export interface UiDiagnosticSeveritySummary {
  readonly severity: UiSeverity
  readonly label: string
}

export interface UiDiagnosticsPanelProps {
  readonly diagnostics: readonly UiDiagnostic[]
  readonly summaries: readonly UiDiagnosticSeveritySummary[]
  readonly level: UiHeadingLevel
  readonly disabled?: boolean
}
