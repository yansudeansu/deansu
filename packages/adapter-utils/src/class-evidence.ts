import type { MarkupClassEvidence } from '@deansu/contracts'
import { extractClassTokens } from './class-token.js'

/**
 * Normalizes class membership contributions after the adapter has
 * accounted for its supported binding semantics.
 *
 * Completeness must be established by the caller.
 */
export function createClassEvidence(
  established: readonly string[],
  possible: readonly string[],
  complete: boolean,
): MarkupClassEvidence {
  const establishedNames = new Set(
    established.flatMap((value) => extractClassTokens(value).map(({ name }) => name)),
  )
  const possibleNames = new Set(
    possible.flatMap((value) => extractClassTokens(value).map(({ name }) => name)),
  )

  for (const name of establishedNames) {
    possibleNames.delete(name)
  }

  return {
    established: [...establishedNames],
    possible: [...possibleNames],
    complete,
  }
}

/**
 * Combines mutually alternative class membership outcomes.
 *
 * Only membership established in every alternative remains established.
 * Completeness requires complete evidence for every alternative.
 */
export function mergeAlternativeClassEvidence(
  alternatives: readonly MarkupClassEvidence[],
): MarkupClassEvidence {
  const first = alternatives[0]

  if (!first) {
    return createClassEvidence([], [], false)
  }

  const established = first.established.filter((name) =>
    alternatives.every((alternative) => alternative.established.includes(name)),
  )

  const possible = alternatives.flatMap((alternative) => [
    ...alternative.established,
    ...alternative.possible,
  ])

  return createClassEvidence(
    established,
    possible,
    alternatives.every((alternative) => alternative.complete),
  )
}
