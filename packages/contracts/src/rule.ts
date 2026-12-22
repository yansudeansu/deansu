import type { StyleCondition, StyleScope } from './context.js'
import type { StyleDeclaration } from './declaration.js'
import type { StyleProvenance } from './provenance.js'
import type { StyleSelector } from './selector.js'
import type { SourceLocation } from './source.js'

/**
 * A named or anonymous cascade layer.
 */
export interface StyleLayer {
  readonly name: string | null
  readonly location: SourceLocation
}

/**
 * A normalized CSS style rule.
 */
export interface StyleRule {
  readonly selectors: readonly StyleSelector[]
  readonly declarations: readonly StyleDeclaration[]
  readonly conditions: readonly StyleCondition[]
  readonly scopes: readonly StyleScope[]
  readonly layers?: readonly StyleLayer[]
  readonly location: SourceLocation
  readonly provenance: StyleProvenance
}
