import type { StyleDeclaration } from './declaration.js'
import type { AnalysisEvidence } from './evidence.js'
import type { StyleRule } from './rule.js'
import type { StyleSelector } from './selector.js'

/**
 * A declaration associated with an individual selector.
 */
export interface StyleConflictCandidate {
  readonly selector: StyleSelector
  readonly declaration: StyleDeclaration
  readonly rule: StyleRule
}

/**
 * A comparison between two candidates.
 *
 * This does not identify a cascade winner.
 */
export type StyleConflictComparison = 'first' | 'second' | 'equal' | 'unknown'

/**
 * Describes the relationship between candidate conditional contexts.
 */
export type StyleConflictConditionOverlap =
  'unconditional' | 'shared-conditions' | 'potentially-overlapping'

/**
 * Two declarations that may compete on the same styling subject.
 */
export interface PotentialStyleConflict {
  readonly first: StyleConflictCandidate
  readonly second: StyleConflictCandidate

  readonly overlappingProperties: readonly string[]

  readonly importance: Exclude<StyleConflictComparison, 'unknown'>
  readonly specificity: StyleConflictComparison
  readonly conditionOverlap: StyleConflictConditionOverlap

  readonly evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
}
