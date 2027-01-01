import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ClassContribution, RawClassContribution } from './class-contribution.js'
import { indexNgClassTokens } from './ng-class-contribution.js'

/**
 * Combines authored membership with independent directive and native writes.
 * Conflicting writes remain uncertain without an established update history.
 */
export function resolveCombinedClassEvidence(
  baseline: MarkupClassEvidence,
  directive: RawClassContribution,
  native: ClassContribution,
): MarkupClassEvidence {
  const directiveTokens = indexNgClassTokens(directive)
  const staticEstablished = new Set(baseline.established)
  const staticPossible = new Set(baseline.possible)

  const names = new Set([
    ...baseline.established,
    ...baseline.possible,
    ...directiveTokens.keys(),
    ...native.operations.keys(),
  ])

  const established: string[] = []
  const possible: string[] = []

  for (const name of names) {
    const directiveEntries = directiveTokens.get(name) ?? []
    const nativeOperations = native.operations.get(name) ?? []

    const writers = [
      ...directiveEntries.map((entry) => entry.operations),
      ...(nativeOperations.length === 0 ? [] : [nativeOperations]),
    ]

    const canEnable = writers.some((operations) => operations.includes('enable'))
    const canDisable = writers.some(
      (operations) =>
        operations.includes('disable') ||
        (operations.includes('enable') && operations.includes('defer')),
    )

    const alwaysWrites = writers.some(
      (operations) => operations.length > 0 && !operations.includes('defer'),
    )

    const initiallyPresent = staticEstablished.has(name)
    const initiallyPossible = initiallyPresent || staticPossible.has(name) || !baseline.complete

    const unknownWriter = !directive.complete || !native.complete

    const mayBePresent = canEnable || unknownWriter || (!alwaysWrites && initiallyPossible)

    if (!mayBePresent) {
      continue
    }

    const guaranteedPresent =
      !unknownWriter && !canDisable && (alwaysWrites ? canEnable : initiallyPresent)

    if (guaranteedPresent) {
      established.push(name)
    } else {
      possible.push(name)
    }
  }

  return createClassEvidence(
    established,
    possible,
    baseline.complete && directive.complete && native.complete,
  )
}
