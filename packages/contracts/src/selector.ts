import type { SourceLocation } from './source.js'
import type { StyleProvenance } from './provenance.js'

/**
 * CSS selector specificity in (A, B, C) order.
 */
export type SelectorSpecificity = readonly [id: number, classLike: number, typeLike: number]

/**
 * An individual CSS selector within a source document.
 */
export interface StyleSelector {
  readonly text: string
  readonly location: SourceLocation
  readonly specificity?: SelectorSpecificity
  readonly provenance: StyleProvenance
}
