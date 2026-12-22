import type { SourceLocation } from './source.js'

interface AnalysisEvidenceBase {
  readonly reason: string
  readonly locations: readonly SourceLocation[]
}

/**
 * Describes the evidence supporting an analysis finding.
 */
export type AnalysisEvidence =
  | (AnalysisEvidenceBase & {
      readonly kind: 'source'
    })
  | (AnalysisEvidenceBase & {
      readonly kind: 'inferred'
    })
  | (AnalysisEvidenceBase & {
      readonly kind: 'runtime'
      readonly observationId: string
    })
