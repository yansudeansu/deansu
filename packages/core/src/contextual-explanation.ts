import type { ContextualExplanationEvidence } from './contextual-explanation-evidence.js'
import type {
  ExplanationApplicabilityParameters,
  ExplanationCandidateContextParameters,
  ExplanationConditionalPriorityParameters,
  ExplanationConflictParameters,
  ExplanationContributionParameters,
  ExplanationInheritanceParameters,
  ExplanationOrderingLimitationParameters,
  ExplanationPriorityParameters,
  ExplanationRankingParameters,
} from './contextual-explanation-parameters.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

interface ExplanationParametersByFamily {
  readonly applicability: ExplanationApplicabilityParameters
  readonly priority: ExplanationPriorityParameters
  readonly 'conditional-priority': ExplanationConditionalPriorityParameters
  readonly ranking: ExplanationRankingParameters
  readonly limitation: ExplanationCandidateContextParameters
  readonly 'ordering-limitation': ExplanationOrderingLimitationParameters
  readonly 'property-relationship': ExplanationCandidateContextParameters
  readonly conflict: ExplanationConflictParameters
  readonly contribution: ExplanationContributionParameters
  readonly inheritance: ExplanationInheritanceParameters
}

/**
 * Connects an analysis reason to its structured parameters
 * and supporting source evidence.
 *
 * Explanations describe analysis decisions without introducing
 * presentation text or independently determining cascade outcomes.
 */
export type ContextualExplanation = {
  [Family in ContextualExplanationReason['family']]: {
    readonly reason: Extract<ContextualExplanationReason, { readonly family: Family }>
    readonly parameters: ExplanationParametersByFamily[Family]
    readonly evidence: readonly ContextualExplanationEvidence[]
  }
}[ContextualExplanationReason['family']]

/**
 * Narrows an explanation to its corresponding reason and parameter family.
 */
export function isContextualExplanationFamily<Family extends ContextualExplanationReason['family']>(
  explanation: ContextualExplanation,
  family: Family,
): explanation is Extract<ContextualExplanation, { reason: { family: Family } }> {
  return explanation.reason.family === family
}
