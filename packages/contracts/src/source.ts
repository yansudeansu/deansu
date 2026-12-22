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
 * A source document provided to the analysis engine.
 */
export interface SourceDocument {
  readonly uri: string
  readonly languageId: LanguageId
  readonly content: string
}
