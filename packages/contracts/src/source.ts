import type { LanguageId } from './language.js'

/**
 * A position within a source file.
 *
 * Lines and columns are zero-based.
 * Offsets are measured in UTF-16 code units.
 */
export interface SourcePosition {
  readonly line: number
  readonly column: number
  readonly offset: number
}

/**
 * A range within a source file.
 *
 * The start position is inclusive.
 * The end position is exclusive.
 */
export interface SourceRange {
  readonly start: SourcePosition
  readonly end: SourcePosition
}

/**
 * A location within a source document.
 */
export interface SourceLocation {
  readonly uri: string
  readonly range: SourceRange
}

/**
 * A range of UTF-16 code units within authored source content.
 *
 * Offsets are relative to the beginning of the authored content.
 * The start offset is inclusive and the end offset is exclusive.
 */
export interface SourceOffsetRange {
  readonly startOffset: number
  readonly endOffset: number
}

/**
 * Decoded source content with its original authored source ranges.
 *
 * Each UTF-16 code unit in the decoded value has a corresponding range.
 * Ranges follow authored source order and may share the same offsets
 * when one authored sequence produces multiple decoded code units.
 * Removed source characters do not have corresponding decoded ranges.
 */
export interface MappedSourceContent {
  readonly value: string
  readonly ranges: readonly SourceOffsetRange[]
}

/**
 * Identifies the package from which a source document was acquired.
 */
export interface SourceDocumentProvenance {
  readonly origin: 'workspace' | 'dependency'
  readonly packageName: string
  readonly packageRootUri: string
}

/**
 * A source document provided to the analysis engine.
 */
export interface SourceDocument {
  readonly uri: string
  readonly languageId: LanguageId
  readonly content: string
  readonly provenance?: SourceDocumentProvenance
}
