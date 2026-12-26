import type { SourceLocation } from './source.js'
import type { StyleProvenance } from './provenance.js'

/**
 * CSS selector specificity in (A, B, C) order.
 */
export type SelectorSpecificity = readonly [id: number, classLike: number, typeLike: number]

/**
 * A single constraint within a supported selector compound.
 */
export type SelectorTest =
  | { readonly kind: 'type' | 'class' | 'id'; readonly name: string }
  | { readonly kind: 'universal' | 'root' | 'hover' }

/**
 * A compound selector and its relationship to the preceding compound.
 *
 * Compounds appear in source order.
 * The first compound has no preceding combinator.
 */
export interface SelectorCompound {
  readonly combinator: 'child' | 'descendant' | null
  readonly tests: readonly SelectorTest[]
}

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

  /** Complete supported selector pattern, when requested and available. */
  readonly pattern?: readonly SelectorCompound[]
  readonly provenance: StyleProvenance
}
