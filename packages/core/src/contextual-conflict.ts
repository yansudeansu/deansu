import type { PotentialStyleConflict, StyleConflictCandidate } from '@deansu/contracts'
import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import {
  evaluateContextualSelectorApplicability,
  type ContextualSelectorApplicability,
} from './contextual-applicability.js'
import {
  evaluateContextualConflictOutcome,
  type ContextualConflictOutcome,
} from './contextual-conflict-outcome.js'
import type { ContextualStylesheetOccurrence } from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'
import { getMarkupContextKey, getMarkupTargetKey } from './markup-context-identity.js'
import { compareConditions } from './condition-overlap.js'

export interface ContextualConflictCandidate {
  readonly candidate: StyleConflictCandidate
  readonly occurrence: ContextualStylesheetOccurrence
  readonly applicability: ContextualSelectorApplicability
}

export type ContextualConflictReason =
  'unassociated-occurrences' | 'disjoint-conditions' | 'candidate-applicability'

export interface ContextualStyleConflict {
  readonly contextKey: string
  readonly targetKey: string
  readonly target: MarkupTarget
  readonly conflict: PotentialStyleConflict
  readonly first: ContextualConflictCandidate
  readonly second: ContextualConflictCandidate
  readonly outcome: ContextualConflictOutcome
  readonly reason: ContextualConflictReason
}

function evaluateCandidate(
  target: MarkupTarget,
  candidate: StyleConflictCandidate,
  occurrence: ContextualStylesheetOccurrence,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): ContextualConflictCandidate {
  return Object.freeze({
    candidate,
    occurrence,
    applicability: evaluateContextualSelectorApplicability(
      target,
      occurrence,
      candidate.rule,
      candidate.selector,
      interpretations,
    ),
  })
}

/**
 * Refines a potential conflict for one authored markup target.
 *
 * The supplied occurrences must belong to the target context
 * and contain their corresponding authored rules.
 *
 * This does not establish cascade priority.
 */
export function refineContextualStyleConflict(
  target: MarkupTarget,
  conflict: PotentialStyleConflict,
  firstOccurrence: ContextualStylesheetOccurrence,
  secondOccurrence: ContextualStylesheetOccurrence,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
): ContextualStyleConflict {
  const contextKey = getMarkupContextKey(target.context)
  const targetKey = getMarkupTargetKey(target)

  const first = evaluateCandidate(target, conflict.first, firstOccurrence, interpretations)
  const second = evaluateCandidate(target, conflict.second, secondOccurrence, interpretations)

  const associated =
    firstOccurrence.contextKey === contextKey &&
    secondOccurrence.contextKey === contextKey &&
    firstOccurrence.occurrence.analysis.result.rules.includes(conflict.first.rule) &&
    secondOccurrence.occurrence.analysis.result.rules.includes(conflict.second.rule)

  const reason: ContextualConflictReason = !associated
    ? 'unassociated-occurrences'
    : compareConditions(first.applicability.conditions, second.applicability.conditions) ===
        'disjoint'
      ? 'disjoint-conditions'
      : 'candidate-applicability'

  const outcome: ContextualConflictOutcome =
    reason === 'unassociated-occurrences'
      ? 'uncertain'
      : reason === 'disjoint-conditions'
        ? 'excluded'
        : evaluateContextualConflictOutcome(
            first.applicability.outcome,
            second.applicability.outcome,
          )

  return Object.freeze({
    contextKey,
    targetKey,
    target,
    conflict,
    first,
    second,
    outcome,
    reason,
  })
}
