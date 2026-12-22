import type { StyleDeclaration } from './declaration.js'
import type { AnalysisEvidence } from './evidence.js'
import type { StyleRule } from './rule.js'
import type { SourceLocation } from './source.js'

/**
 * The styling context surrounding a custom property occurrence.
 */
export type CustomPropertyContext = Pick<
  StyleRule,
  'selectors' | 'selectorOrigin' | 'conditions' | 'scopes' | 'layers' | 'nesting' | 'location'
>

/**
 * A custom property declaration.
 */
export interface CustomPropertyDefinition {
  /** Decoded, case-sensitive custom property name. */
  readonly name: string

  /** Location of the original property name. */
  readonly location: SourceLocation

  readonly declaration: StyleDeclaration
  readonly context: CustomPropertyContext
}

/**
 * The authored fallback of a var() expression.
 */
export interface CustomPropertyFallback {
  /** Original text following the separating comma. */
  readonly text: string

  readonly location: SourceLocation
}

/**
 * A reference to a custom property within a declaration value.
 */
export interface CustomPropertyReference {
  /** Decoded, case-sensitive custom property name. */
  readonly name: string

  /** Location of the referenced property name. */
  readonly location: SourceLocation

  /** Location of the complete var() expression. */
  readonly functionLocation: SourceLocation

  /**
   * Undefined indicates no fallback.
   * An empty fallback is represented explicitly.
   */
  readonly fallback?: CustomPropertyFallback

  readonly declaration: StyleDeclaration
  readonly context: CustomPropertyContext
}

/**
 * A potential dependency between a reference and a definition.
 *
 * Does not establish which definition supplies the computed value.
 */
export interface CustomPropertyDependency {
  readonly reference: CustomPropertyReference
  readonly definition: CustomPropertyDefinition
  readonly evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
}

/**
 * Custom property occurrences discovered during styling analysis.
 */
export interface CustomPropertyFindings {
  readonly definitions: readonly CustomPropertyDefinition[]
  readonly references: readonly CustomPropertyReference[]
}
