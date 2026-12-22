import type { StyleCondition, StyleScope } from './context.js'
import type { StyleDeclaration } from './declaration.js'
import type { StyleProvenance } from './provenance.js'
import type { StyleSelector } from './selector.js'
import type { SourceLocation } from './source.js'

/**
 * A named or anonymous cascade layer.
 */
export interface StyleLayer {
  /** Null represents an anonymous layer. */
  readonly name: string | null
  readonly location: SourceLocation
}

/**
 * Represents an enclosing style rule in a nested styling context.
 */
export interface StyleNestingContext {
  readonly selectors: readonly StyleSelector[]
  readonly location: SourceLocation
}

/**
 * A normalized CSS style rule or contextual declaration group.
 */
export interface StyleRule {
  readonly selectors: readonly StyleSelector[]

  /**
   * Indicates whether selectors are explicitly authored for this rule
   * or inherited from an enclosing rule.
   *
   * Undefined indicates unavailable origin information.
   */
  readonly selectorOrigin?: 'authored' | 'inherited'

  /** Declarations in source order. */
  readonly declarations: readonly StyleDeclaration[]

  /** Surrounding conditions, ordered from outermost to innermost. */
  readonly conditions: readonly StyleCondition[]

  readonly scopes: readonly StyleScope[]

  /**
   * Cascade layer information.
   *
   * Undefined indicates unavailable information.
   * An empty array indicates an unlayered rule.
   */
  readonly layers?: readonly StyleLayer[]

  /**
   * Enclosing style rules, ordered from outermost to innermost.
   *
   * Undefined indicates unavailable context.
   * An empty array indicates no enclosing style rules.
   */
  readonly nesting?: readonly StyleNestingContext[]

  /** Source location of the represented rule or declaration group. */
  readonly location: SourceLocation

  readonly provenance: StyleProvenance
}
