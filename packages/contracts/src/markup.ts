import type { FrameworkProvenance } from './framework-provenance.js'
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
  | {
      /**
       * An attribute whose name and value depend on authored expressions.
       */
      readonly kind: 'dynamic-name'
      readonly nameExpression: string
      readonly expression: string
      readonly location: SourceLocation
      readonly nameLocation: SourceLocation
      readonly expressionLocation: SourceLocation
    }
  | {
      /**
       * Conditional membership of an individual class.
       */
      readonly kind: 'class-toggle'
      readonly name: string
      readonly expression: string
      /** Statically established expression truthiness, when available. */
      readonly truthiness?: 'truthy' | 'falsy' | 'unknown'
      readonly location: SourceLocation
      readonly nameLocation: SourceLocation
      readonly expressionLocation: SourceLocation
    }

/**
 * Static evidence about class membership on an authored element.
 *
 * This does not establish that the element itself is rendered.
 */
export interface MarkupClassEvidence {
  /** Class names whose membership is statically established. */
  readonly established: readonly string[]

  /** Class names whose membership is possible but not established. */
  readonly possible: readonly string[]

  /**
   * Whether all potentially present class names are accounted for.
   *
   * When false, additional class names may be present.
   */
  readonly complete: boolean
}

/**
 * Static evidence about the kind of element represented by markup.
 *
 * Native identity does not establish that the element is rendered.
 * Component and special nodes must not be interpreted as native
 * elements merely from their authored names.
 */
export type MarkupElementIdentity = 'native' | 'component' | 'special' | 'unknown'

/**
 * Static structural evidence within a markup interpretation.
 *
 * Established evidence describes supported authored or parsed
 * structure, not an observed runtime DOM.
 */
export interface MarkupStructuralEvidence {
  readonly presence: 'established' | 'conditional' | 'inert' | 'unknown'

  readonly multiplicity: 'single' | 'repeated' | 'unknown'

  /**
   * Whether the authored parent represents the element parent.
   * Root elements do not establish an external parent.
   */
  readonly parent: 'established' | 'unknown'

  /**
   * Whether authored children form an established element
   * sequence without unresolved structural expansion.
   */
  readonly children: 'established' | 'unknown'
}

/**
 * Static evidence about an individual unqualified DOM attribute.
 *
 * Attribute evidence does not establish element presence or
 * describe mutations performed by arbitrary runtime code.
 */
export interface MarkupAttributeEvidence {
  readonly name: string

  /** Established or possible serialized attribute values. */
  readonly values: readonly string[]

  /** Whether the attribute may be absent. */
  readonly mayBeAbsent: boolean

  /** Whether all possible attribute values are accounted for. */
  readonly complete: boolean
}

/**
 * Static evidence about attributes represented by authored markup.
 */
export interface MarkupAttributesEvidence {
  readonly attributes: readonly MarkupAttributeEvidence[]

  /** Whether all potentially present attribute names are accounted for. */
  readonly complete: boolean
}

interface MarkupElementBase {
  readonly attributeEvidence?: MarkupAttributesEvidence
  readonly structuralEvidence?: MarkupStructuralEvidence
  readonly identity?: MarkupElementIdentity
  readonly tagName: string
  readonly namespace?: string
  readonly attributes: readonly MarkupAttribute[]

  /**
   * Authored expressions and spreads whose runtime attribute values
   * are not established.
   */
  readonly dynamicAttributes?: readonly MarkupDynamicAttribute[]

  /**
   * Element-level class membership evidence, accounting for supported
   * attribute and binding semantics.
   */
  readonly classEvidence?: MarkupClassEvidence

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
   * Child elements in authored or parsed order.
   *
   * Template children do not necessarily represent rendered
   * children or siblings.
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
export type MarkupElement = FrameworkProvenance &
  (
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
  )
