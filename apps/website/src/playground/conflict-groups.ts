import type { PotentialStyleConflict, StyleConflictCandidate } from '@deansu/contracts'

export interface PlaygroundConflictGroup {
  readonly properties: readonly string[]
  readonly candidates: readonly StyleConflictCandidate[]
  readonly conflicts: readonly PotentialStyleConflict[]
}

function candidateKey(candidate: StyleConflictCandidate): string {
  const selector = candidate.selector.location
  const declaration = candidate.declaration.location

  return JSON.stringify([
    selector.uri,
    selector.range.start.offset,
    selector.range.end.offset,
    declaration.uri,
    declaration.range.start.offset,
    declaration.range.end.offset,
  ])
}

/**
 * Groups related conflicts without discarding their individual evidence.
 *
 * Connected declarations do not necessarily apply simultaneously.
 */
export function groupPlaygroundConflicts(
  conflicts: readonly PotentialStyleConflict[],
): readonly PlaygroundConflictGroup[] {
  const groups: PlaygroundConflictGroup[] = []

  const byProperties = Map.groupBy(conflicts, (conflict) =>
    JSON.stringify(conflict.overlappingProperties.toSorted()),
  )

  for (const related of byProperties.values()) {
    const adjacency = new Map<string, PotentialStyleConflict[]>()

    for (const conflict of related) {
      for (const candidate of [conflict.first, conflict.second]) {
        const key = candidateKey(candidate)
        const entries = adjacency.get(key)

        if (entries) {
          entries.push(conflict)
        } else {
          adjacency.set(key, [conflict])
        }
      }
    }

    const visited = new Set<PotentialStyleConflict>()

    for (const conflict of related) {
      if (visited.has(conflict)) {
        continue
      }

      const candidates = new Map<string, StyleConflictCandidate>()
      const members: PotentialStyleConflict[] = []
      const pending = [conflict]

      while (pending.length) {
        const current = pending.pop()

        if (!current || visited.has(current)) {
          continue
        }

        visited.add(current)
        members.push(current)

        for (const candidate of [current.first, current.second]) {
          const key = candidateKey(candidate)

          if (candidates.has(key)) {
            continue
          }

          candidates.set(key, candidate)

          for (const adjacent of adjacency.get(key) ?? []) {
            if (!visited.has(adjacent)) {
              pending.push(adjacent)
            }
          }
        }
      }

      groups.push({
        properties: conflict.overlappingProperties,
        candidates: [...candidates.values()].toSorted(
          (first, second) =>
            first.declaration.location.range.start.offset -
            second.declaration.location.range.start.offset,
        ),
        conflicts: members,
      })
    }
  }

  return groups
}
