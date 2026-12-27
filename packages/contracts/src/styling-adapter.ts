import type { AdapterAnalysisResult, AdapterMetadata } from './adapter.js'
import type { CustomPropertyFindings } from './custom-property.js'
import type { ClassDefinition } from './reference.js'
import type { StyleRule } from './rule.js'
import type { SourceDocument } from './source.js'
import type { StylesheetImport } from './stylesheet-import.js'

/**
 * Represents normalized findings produced by a styling adapter.
 */
export interface StylingAnalysisResult extends AdapterAnalysisResult {
  readonly rules: readonly StyleRule[]
  readonly classDefinitions: readonly ClassDefinition[]

  /** Undefined when stylesheet import discovery is unavailable. */
  readonly imports?: readonly StylesheetImport[]

  /**
   * Undefined indicates unavailable custom property analysis.
   * Empty findings indicate no occurrences were discovered.
   */
  readonly customProperties?: CustomPropertyFindings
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
