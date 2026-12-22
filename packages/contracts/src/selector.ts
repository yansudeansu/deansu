import type { SourceLocation } from './source.js'
import type { StyleProvenance } from './provenance.js'

/**
 * CSS selector specificity in (A, B, C) order.
 */
export type SelectorSpecificity = readonly [id: number, classLike: number, typeLike: number]

/**
 * Known constraints on the subject of a selector.
 *
 * These constraints do not represent complete selector matching.
 */
export interface SelectorSubject {
  /** An explicitly known element type name. */
  readonly typeName?: string

  /** An explicitly known ID constraint. */
  readonly id?: string

  /**
   * Null represents an ordinary element.
   * Undefined indicates an unknown pseudo-element target.
   */
  readonly pseudoElement?: string | null
}

/**
 * An individual CSS selector within a source document.
 */
export interface StyleSelector {
  readonly text: string
  readonly location: SourceLocation
  readonly specificity?: SelectorSpecificity
  readonly subject?: SelectorSubject
  readonly provenance: StyleProvenance
}
