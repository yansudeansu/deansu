import type { UiSeverity } from '../../atoms/severity-indicator/types.js'

export interface UiDiagnosticItemProps {
  readonly severity: UiSeverity
  readonly severityLabel: string
  readonly title: string
  readonly description?: string
}
