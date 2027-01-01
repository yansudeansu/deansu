import type { FrameworkProvenance } from './framework-provenance.js'
import type { LanguageId } from './language.js'
import type { MappedSourceContent, SourceLocation } from './source.js'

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
 * A declaration list extracted from an inline style attribute.
 */
export interface InlineStyleContent {
  readonly languageId: LanguageId

  /** Authored declaration-list content, excluding attribute delimiters. */
  readonly location: SourceLocation

  /** Decoded content and its mapping to the original source, when needed. */
  readonly mappedContent?: MappedSourceContent
}

/**
 * A normalized declaration input requiring styling interpretation.
 *
 * Locations identify authored evidence rather than offsets within
 * serialized CSS. Input ordering may differ from authored source order.
 */
export interface InlineStyleDeclarationInput {
  readonly property: string
  readonly value: string

  /** Explicit importance established independently of the serialized value. */
  readonly important?: boolean

  readonly location: SourceLocation
  readonly propertyLocation: SourceLocation
  readonly valueLocation: SourceLocation
}

/**
 * Individually normalized inline styling inputs.
 *
 * Completeness describes supported framework interpretation,
 * not CSS grammar validity or runtime applicability.
 */
export interface InlineStyleDeclarationInputs {
  readonly languageId: LanguageId
  readonly declarations: readonly InlineStyleDeclarationInput[]
  readonly complete: boolean
}

/**
 * Authored inline styling associated with a markup element.
 *
 * Entries retain authored order and do not establish the final
 * runtime style object or computed CSS declarations.
 */
export interface InlineStyleFinding extends FrameworkProvenance {
  readonly location: SourceLocation
  readonly element: SourceLocation
  readonly component?: SourceLocation
  readonly entries: readonly (InlineStyleProperty | UnresolvedInlineStyle)[]

  /**
   * Authored declaration-list content requiring styling interpretation.
   * Undefined does not imply that the element has no inline styling.
   */
  readonly content?: InlineStyleContent

  /**
   * Individually normalized declarations requiring styling interpretation.
   * Their order represents supported framework semantics.
   * Authored entries remain independently available.
   */
  readonly declarationInputs?: InlineStyleDeclarationInputs
}
