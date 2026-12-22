import type { AdapterAnalysisResult, AdapterMetadata } from './adapter.js'
import type { ClassDefinition } from './reference.js'
import type { StyleRule } from './rule.js'
import type { SourceDocument } from './source.js'

/**
 * Represents normalized findings produced by a styling adapter.
 */
export interface StylingAnalysisResult extends AdapterAnalysisResult {
  readonly rules: readonly StyleRule[]
  readonly classDefinitions: readonly ClassDefinition[]
}

/**
 * An adapter responsible for analyzing a styling language or system.
 *
 * Implementations normalize styling information into the shared
 * analysis model without exposing parser-specific structures.
 */
export interface StylingAdapter extends AdapterMetadata {
  readonly kind: 'styling'

  readonly analyze: (
    document: SourceDocument,
  ) => StylingAnalysisResult | Promise<StylingAnalysisResult>
}
