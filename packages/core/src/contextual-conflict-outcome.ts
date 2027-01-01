import type { ContextualApplicabilityOutcome } from './contextual-applicability.js'

export type ContextualConflictOutcome =
  'established' | 'excluded' | 'conditional' | 'uncertain' | 'unsupported'

function isExcluded(outcome: ContextualApplicabilityOutcome): boolean {
  return outcome === 'no-match' || outcome === 'outside-scope' || outcome === 'inactive'
}

/**
 * Evaluates whether two declaration candidates can affect
 * the same contextual markup target.
 *
 * Established overlap does not establish cascade priority
 * or a computed-value difference.
 */
export function evaluateContextualConflictOutcome(
  first: ContextualApplicabilityOutcome,
  second: ContextualApplicabilityOutcome,
): ContextualConflictOutcome {
  if (isExcluded(first) || isExcluded(second)) {
    return 'excluded'
  }

  if (first === 'unsupported' || second === 'unsupported') {
    return 'unsupported'
  }

  if (first === 'uncertain' || second === 'uncertain') {
    return 'uncertain'
  }

  if (first === 'conditional' || second === 'conditional') {
    return 'conditional'
  }

  return 'established'
}
