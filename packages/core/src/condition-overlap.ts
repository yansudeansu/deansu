import type { StyleCondition, StyleConflictConditionOverlap } from '@deansu/contracts'

export type ConditionOverlap = StyleConflictConditionOverlap | 'disjoint'

/**
 * Compares conditional contexts without evaluating complete CSS conditions.
 */
export function compareConditions(
  first: readonly StyleCondition[],
  second: readonly StyleCondition[],
): ConditionOverlap {
  const mediaTypes = new Set(
    [...first, ...second].flatMap((condition) =>
      condition.kind === 'media' && condition.mediaType !== undefined ? [condition.mediaType] : [],
    ),
  )

  if (mediaTypes.size > 1) {
    return 'disjoint'
  }

  if (first.length === 0 && second.length === 0) {
    return 'unconditional'
  }

  if (
    first.length === second.length &&
    first.every(
      (condition, index) =>
        condition.kind === second[index]?.kind && condition.text === second[index]?.text,
    )
  ) {
    return 'shared-conditions'
  }

  return 'potentially-overlapping'
}
