import type { AnalysisDiagnostic } from './diagnostic.js'
import type { LanguageId } from './language.js'
import type { SourceDocument } from './source.js'

/**
 * Identifies an analysis adapter and the languages it supports.
 */
export interface AdapterMetadata {
  /**
   * A stable identifier for the adapter.
   */
  readonly id: string

  readonly supportedLanguageIds: readonly LanguageId[]
}

/**
 * Describes the outcome of an analysis operation.
 */
export type AnalysisStatus = 'complete' | 'partial' | 'failed'

/**
 * Shared information returned by analysis adapters.
 *
 * Specialized adapter results extend this contract with
 * their respective analysis findings.
 */
export interface AdapterAnalysisResult {
  readonly documentUri: SourceDocument['uri']

  readonly status: AnalysisStatus

  readonly diagnostics: readonly AnalysisDiagnostic[]
}
