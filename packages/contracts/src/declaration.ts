import type { SourceLocation } from './source.js'
import type { StyleProvenance } from './provenance.js'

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

  readonly value: string
  readonly important: boolean
  readonly location: SourceLocation
  readonly propertyLocation?: SourceLocation
  readonly valueLocation?: SourceLocation
  readonly provenance: StyleProvenance
}
