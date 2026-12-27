import type { AnalysisDiagnostic } from '@deansu/contracts'

export interface ProjectDiscoveryDiagnostic extends AnalysisDiagnostic {
  readonly uri: string
}
