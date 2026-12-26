import type { SourceLocation } from './source.js'

/**
 * An authored stylesheet import.
 *
 * The target is unresolved and may refer to a local or external resource.
 */
export interface StylesheetImport {
  readonly specifier: string

  /** Location of the complete import rule. */
  readonly location: SourceLocation

  /** Location of the authored string or url() expression. */
  readonly specifierLocation: SourceLocation

  /** Authored layer, supports or media modifiers, when present. */
  readonly modifiers?: string

  /**
   * Whether the import precedes other stylesheet rules.
   *
   * This describes placement only and does not establish full validity.
   */
  readonly placement: 'leading' | 'late'
}
