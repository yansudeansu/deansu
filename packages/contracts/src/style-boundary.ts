import type { AnalysisEvidence } from './evidence.js'
import type { SourceLocation } from './source.js'

/**
 * A framework-specific interpretation of a selector's
 * relationship to its enclosing styling boundary.
 *
 * This does not establish a runtime selector match.
 */
export interface SelectorBoundary {
  readonly kind: 'deep' | 'global' | 'slotted' | 'host' | 'host-context'
  readonly framework: string

  /** Location of the complete authored selector. */
  readonly selectorLocation: SourceLocation

  /** Location of the syntax establishing the boundary. */
  readonly location: SourceLocation

  /** Location of the component declaring the stylesheet. */
  readonly owner: SourceLocation

  /** Location of the affected selector argument, when available. */
  readonly argumentLocation?: SourceLocation

  readonly evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
}

/**
 * An attribute resembling a framework-generated scope marker.
 *
 * Its name alone does not establish generated provenance
 * or an association with a particular component.
 */
export interface ScopeAttributeCandidate {
  readonly framework: string
  readonly kind: 'component' | 'slot'
  readonly name: string
  readonly location: SourceLocation
  readonly selectorLocation: SourceLocation
  readonly evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
}

/**
 * Static interpretation of framework-specific styling boundaries.
 */
export interface StyleBoundaryFindings {
  readonly boundaries: readonly SelectorBoundary[]
  readonly scopeAttributes: readonly ScopeAttributeCandidate[]
}
