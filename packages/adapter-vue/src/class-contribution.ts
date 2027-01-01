import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'

/**
 * Combines contributions whose class names are independently additive.
 *
 * The caller must account for normalization and property precedence
 * before combining membership evidence.
 */
export function combineClassContributions(
  contributions: readonly MarkupClassEvidence[],
): MarkupClassEvidence {
  return createClassEvidence(
    contributions.flatMap(({ established }) => established),
    contributions.flatMap(({ possible }) => possible),
    contributions.every(({ complete }) => complete),
  )
}

/**
 * Preserves known candidate names when an unresolved write may replace
 * the class value or otherwise invalidate its membership.
 */
export function invalidateClassContribution(evidence: MarkupClassEvidence): MarkupClassEvidence {
  return createClassEvidence([], [...evidence.established, ...evidence.possible], false)
}
