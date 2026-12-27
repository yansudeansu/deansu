import type { SourceLocation } from './source.js'

/**
 * An attribute associated with a markup element.
 */
export interface MarkupAttribute {
  readonly name: string

  /**
   * The normalized attribute value.
   */
  readonly value: string

  readonly namespace?: string
  readonly prefix?: string
  readonly location?: SourceLocation
  readonly nameLocation?: SourceLocation

  /**
   * Identifies the original attribute value, excluding surrounding quotes.
   */
  readonly valueLocation?: SourceLocation
}

/**
 * An authored attribute expression whose runtime value is not established.
 */
export type MarkupDynamicAttribute =
  | {
      readonly kind: 'expression'
      readonly name: string
      readonly expression: string
      readonly location: SourceLocation
      readonly nameLocation: SourceLocation
      readonly expressionLocation: SourceLocation
    }
  | {
      readonly kind: 'spread'
      readonly expression: string
      readonly location: SourceLocation
      readonly expressionLocation: SourceLocation
    }

interface MarkupElementBase {
  readonly tagName: string
  readonly namespace?: string
  readonly attributes: readonly MarkupAttribute[]

  /**
   * Authored expressions and spreads whose runtime attribute values
   * are not established.
   */
  readonly dynamicAttributes?: readonly MarkupDynamicAttribute[]

  /**
   * Distinguishes authored template structure from parsed document structure.
   *
   * Undefined preserves the adapter's existing markup interpretation.
   */
  readonly structure?: 'document' | 'template'

  /**
   * Source location of the owning component, when identifiable.
   */
  readonly component?: SourceLocation

  /**
   * Direct child elements in parsed document order.
   */
  readonly children: readonly MarkupElement[]

  /**
   * Elements within a separate template fragment.
   *
   * These are not ordinary children of the containing element.
   */
  readonly templateContent?: readonly MarkupElement[]
}

/**
 * An element within a normalized markup structure.
 *
 * Implicit elements are introduced by parsing rather than
 * directly represented by authored source markup.
 */
export type MarkupElement =
  | (MarkupElementBase & {
      readonly origin: 'authored'
      readonly location: SourceLocation
      readonly startTagLocation?: SourceLocation
      readonly endTagLocation?: SourceLocation
    })
  | (MarkupElementBase & {
      readonly origin: 'implicit'
      readonly location?: never
      readonly startTagLocation?: never
      readonly endTagLocation?: never
    })
