import type { SourceLocation } from './source.js'

interface InlineStylePropertyBase {
  readonly property: string
  readonly location: SourceLocation
  readonly propertyLocation: SourceLocation
  readonly valueLocation: SourceLocation
}

/**
 * An authored inline style property.
 *
 * Literal values retain their source-level types rather than
 * representing computed or serialized CSS values.
 */
export type InlineStyleProperty =
  | (InlineStylePropertyBase & {
      readonly kind: 'static'
      readonly value: string | number | boolean | null
    })
  | (InlineStylePropertyBase & {
      readonly kind: 'unresolved'
      readonly expression: string
    })

/**
 * An inline style expression or object member that cannot be
 * represented as a statically named property.
 */
export interface UnresolvedInlineStyle {
  readonly kind: 'unresolved'
  readonly expression: string
  readonly location: SourceLocation
}

/**
 * Authored inline styling associated with a markup element.
 *
 * Entries retain authored order and do not establish the final
 * runtime style object or computed CSS declarations.
 */
export interface InlineStyleFinding {
  readonly location: SourceLocation
  readonly element: SourceLocation
  readonly component?: SourceLocation
  readonly entries: readonly (InlineStyleProperty | UnresolvedInlineStyle)[]
}
