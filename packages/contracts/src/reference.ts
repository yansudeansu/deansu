import type { FrameworkProvenance } from './framework-provenance.js'
import type { StyleScope } from './context.js'
import type { StyleProvenance } from './provenance.js'
import type { SourceLocation } from './source.js'
import type { AnalysisEvidence } from './evidence.js'

/**
 * An occurrence of a class selector within a style rule.
 *
 * This does not imply that the selector matches an element.
 */
export interface ClassDefinition {
  readonly name: string
  readonly location: SourceLocation
  readonly selectorLocation: SourceLocation
  readonly scopes: readonly StyleScope[]
  readonly provenance: StyleProvenance
}

interface ClassReferenceBase {
  readonly location: SourceLocation
  readonly component?: SourceLocation
}

/**
 * A class reference discovered within a source document.
 */
export type ClassReference = FrameworkProvenance &
  (
    | (ClassReferenceBase & {
        readonly kind: 'static'
        readonly name: string
      })
    | (ClassReferenceBase & {
        readonly kind: 'possible'
        readonly name: string
      })
    | (ClassReferenceBase & {
        readonly kind: 'unresolved'
        readonly expression: string
      })
  )

/**
 * A relationship between a class definition and a known
 * source-level class reference.
 */
export interface ClassReferenceRelationship {
  readonly definition: ClassDefinition
  readonly reference: Extract<ClassReference, { readonly name: string }>
  readonly evidence: AnalysisEvidence
}
