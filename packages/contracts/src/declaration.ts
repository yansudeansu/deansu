import type { SourceLocation } from './source.js'
import type { StyleProvenance } from './provenance.js'

/**
 * Describes the result of static property grammar interpretation.
 */
export type DeclarationValueEvidence = 'grammar-matched' | 'grammar-mismatch' | 'unresolved'

/**
 * A statically recognized CSS-wide keyword.
 */
export type CssWideKeyword = 'initial' | 'inherit' | 'unset' | 'revert' | 'revert-layer'

/**
 * An individual CSS property declaration.
 */
export interface StyleDeclaration {
  readonly property: string

  /**
   * Decoded property name for semantic comparison.
   *
   * Ordinary CSS property names are ASCII case-normalized.
   * Custom property names retain their case.
   */
  readonly normalizedProperty?: string

  /**
   * Static CSS grammar evidence, not browser acceptance or computed validity.
   *
   * Missing evidence means the producing adapter did not evaluate the value.
   */
  readonly valueEvidence?: DeclarationValueEvidence

  /**
   * Decoded CSS-wide keyword when the entire authored value
   * consists of that keyword.
   */
  readonly cssWideKeyword?: CssWideKeyword

  readonly value: string
  readonly important: boolean
  readonly location: SourceLocation
  readonly propertyLocation?: SourceLocation
  readonly valueLocation?: SourceLocation
  readonly provenance: StyleProvenance
}
