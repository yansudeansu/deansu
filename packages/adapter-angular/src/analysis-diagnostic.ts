import type { AnalysisDiagnostic } from '@deansu/contracts'

export function createAnalysisFailureDiagnostic(error: unknown): AnalysisDiagnostic {
  return {
    code: 'angular-analysis-failed',
    severity: 'error',
    message: error instanceof Error ? error.message : String(error),
    source: 'angular',
  }
}
