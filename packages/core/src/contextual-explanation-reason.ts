import type { ContextualColorInheritanceReason } from './contextual-color-inheritance.js'
import type { ContextualApplicabilityOutcome } from './contextual-applicability.js'
import type { ContextualConflictOutcome } from './contextual-conflict-outcome.js'
import type {
  ContextualConditionalComparison,
  ContextualOrderLimitation,
  ContextualPriorityLimitation,
  ContextualPriorityStatus,
} from './contextual-declaration-priority.js'
import type { ContextualPropertyRelationship } from './contextual-property-relationship.js'
import type { DeclarationContributionStatus } from './declaration-contribution.js'
import type { DeclarationPriorityReason } from './priority-comparison.js'
import type { StylesheetOrderLimitation } from './stylesheet-order.js'

/**
 * Language-independent explanation identifiers derived from contextual analysis.
 *
 * The family distinguishes identifiers with different analysis semantics.
 * Reason codes do not independently establish applicability or cascade priority.
 */
export type ContextualExplanationReason =
  | {
      readonly family: 'applicability'
      readonly code: ContextualApplicabilityOutcome
    }
  | {
      readonly family: 'priority'
      readonly code: DeclarationPriorityReason
    }
  | {
      readonly family: 'conditional-priority'
      readonly code: ContextualConditionalComparison['reason']
    }
  | {
      readonly family: 'ranking'
      readonly code: ContextualPriorityStatus
    }
  | {
      readonly family: 'limitation'
      readonly code: ContextualPriorityLimitation
    }
  | {
      readonly family: 'ordering-limitation'
      readonly code: StylesheetOrderLimitation['reason'] | ContextualOrderLimitation['reason']
    }
  | {
      readonly family: 'property-relationship'
      readonly code: ContextualPropertyRelationship
    }
  | {
      readonly family: 'conflict'
      readonly code: ContextualConflictOutcome
    }
  | {
      readonly family: 'contribution'
      readonly code: DeclarationContributionStatus
    }
  | {
      readonly family: 'inheritance'
      readonly code: ContextualColorInheritanceReason
    }
