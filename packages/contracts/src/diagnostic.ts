import type { SourceLocation } from './source.js'

/**
 * Describes the severity of an analysis diagnostic.
 */
export type DiagnosticSeverity = 'error' | 'warning' | 'info' | 'hint'

/**
 * Represents a problem, limitation, or recommendation
 * reported during analysis.
 */
export interface AnalysisDiagnostic {
  /**
   * A stable identifier for the diagnostic within its source.
   */
  readonly code: string

  readonly severity: DiagnosticSeverity

  /**
   * A human-readable description of the diagnostic.
   */
  readonly message: string

  /**
   * Identifies the adapter or analysis module reporting the diagnostic.
   */
  readonly source: string

  /**
   * The associated document URI, when available.
   * Does not imply a precise source location.
   */
  readonly documentUri?: string

  /**
   * The primary source location, when available.
   */
  readonly location?: SourceLocation

  /**
   * Additional source locations relevant to the diagnostic.
   */
  readonly relatedLocations?: readonly SourceLocation[]
}
