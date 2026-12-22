import type { SelectorSpecificity } from '@deansu/contracts'

/**
 * Combines two specificity tuples.
 */
export function addSpecificities(
  left: SelectorSpecificity,
  right: SelectorSpecificity,
): SelectorSpecificity {
  return [left[0] + right[0], left[1] + right[1], left[2] + right[2]]
}

/**
 * Compares selector specificities lexicographically.
 *
 * Returns a negative number, zero, or a positive number
 * when the left specificity is lower, equal, or higher.
 */
export function compareSpecificities(
  left: SelectorSpecificity,
  right: SelectorSpecificity,
): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

/**
 * Returns the highest specificity in a collection.
 *
 * An empty collection has no maximum specificity.
 */
export function maxSpecificity(
  specificities: readonly SelectorSpecificity[],
): SelectorSpecificity | undefined {
  return specificities.reduce<SelectorSpecificity | undefined>(
    (maximum, specificity) =>
      maximum === undefined || compareSpecificities(specificity, maximum) > 0
        ? specificity
        : maximum,
    undefined,
  )
}
