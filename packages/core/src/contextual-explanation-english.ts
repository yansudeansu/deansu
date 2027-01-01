import { formatContextualApplicabilityEnglish } from './contextual-applicability-english.js'
import { formatContextualConflictEnglish } from './contextual-conflict-english.js'
import {
  formatContextualContributionEnglish,
  formatContextualPropertyRelationshipEnglish,
} from './contextual-contribution-english.js'
import {
  isContextualExplanationFamily,
  type ContextualExplanation,
} from './contextual-explanation.js'
import { formatContextualInheritanceEnglish } from './contextual-inheritance-english.js'
import {
  formatContextualLimitationEnglish,
  formatContextualOrderingLimitationEnglish,
} from './contextual-limitation-english.js'
import {
  formatContextualConditionalPriorityEnglish,
  formatContextualPriorityEnglish,
  formatContextualRankingEnglish,
} from './contextual-priority-english.js'

/**
 * Formats a structured contextual explanation in English.
 *
 * Presentation preserves the recorded analysis decision without
 * independently evaluating applicability or cascade priority.
 */
export function formatContextualExplanationEnglish(explanation: ContextualExplanation): string {
  if (isContextualExplanationFamily(explanation, 'applicability')) {
    return formatContextualApplicabilityEnglish(explanation.reason.code, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'priority')) {
    return formatContextualPriorityEnglish(explanation.reason.code, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'conditional-priority')) {
    return formatContextualConditionalPriorityEnglish(
      explanation.reason.code,
      explanation.parameters,
    )
  }

  if (isContextualExplanationFamily(explanation, 'ranking')) {
    return formatContextualRankingEnglish(explanation.reason.code, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'limitation')) {
    return formatContextualLimitationEnglish(explanation.reason.code, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'ordering-limitation')) {
    return formatContextualOrderingLimitationEnglish(
      explanation.reason.code,
      explanation.parameters,
    )
  }

  if (isContextualExplanationFamily(explanation, 'property-relationship')) {
    return formatContextualPropertyRelationshipEnglish(
      explanation.reason.code,
      explanation.parameters,
    )
  }

  if (isContextualExplanationFamily(explanation, 'conflict')) {
    return formatContextualConflictEnglish(explanation.reason.code, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'contribution')) {
    return formatContextualContributionEnglish(explanation.reason.code, explanation.parameters)
  }

  if (isContextualExplanationFamily(explanation, 'inheritance')) {
    return formatContextualInheritanceEnglish(explanation.reason.code, explanation.parameters)
  }

  const exhaustive: never = explanation
  throw new Error(`Unsupported contextual explanation: ${String(exhaustive)}`)
}
