import type { SelectorSubject } from '@deansu/contracts'

export type SelectorOverlap = 'potential' | 'disjoint' | 'unknown'

function normalizeName(name: string | null): string | null {
  return name === null ? null : name.replace(/[A-Z]/g, (character) => character.toLowerCase())
}

function differKnownNames(
  first: string | null | undefined,
  second: string | null | undefined,
): boolean {
  return (
    first !== undefined && second !== undefined && normalizeName(first) !== normalizeName(second)
  )
}

/**
 * Compares explicit selector subject constraints.
 *
 * ID comparison assumes an HTML-style single-ID element model.
 * ASCII case differences alone do not establish incompatibility.
 */
export function compareSelectorSubjects(
  first: SelectorSubject | undefined,
  second: SelectorSubject | undefined,
): SelectorOverlap {
  if (!first || !second) {
    return 'unknown'
  }

  if (
    differKnownNames(first.typeName, second.typeName) ||
    differKnownNames(first.id, second.id) ||
    differKnownNames(first.pseudoElement, second.pseudoElement)
  ) {
    return 'disjoint'
  }

  return 'potential'
}
