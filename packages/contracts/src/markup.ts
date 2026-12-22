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

interface MarkupElementBase {
  readonly tagName: string
  readonly namespace?: string
  readonly attributes: readonly MarkupAttribute[]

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
