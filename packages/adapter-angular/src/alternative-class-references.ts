import type { ClassReference, SourceLocation } from '@deansu/contracts'

function locationIdentity(location: SourceLocation): readonly [string, number, number] {
  return [location.uri, location.range.start.offset, location.range.end.offset]
}

function referenceIdentity(reference: ClassReference): string {
  return JSON.stringify([
    reference.kind === 'unresolved'
      ? ['unresolved', reference.expression]
      : ['named', reference.name],
    locationIdentity(reference.location),
    reference.component === undefined ? null : locationIdentity(reference.component),
  ])
}

/**
 * Combines alternative interpretations of authored class references.
 * Reference certainty does not establish element membership.
 */
export function mergeAlternativeClassReferences(
  alternatives: readonly (readonly ClassReference[])[],
): readonly ClassReference[] {
  const references = new Map<string, ClassReference>()
  const staticCounts = new Map<string, number>()

  for (const alternative of alternatives) {
    const staticKeys = new Set<string>()
    const possibleKeys = new Set<string>()

    for (const reference of alternative) {
      const key = referenceIdentity(reference)

      if (!references.has(key)) {
        references.set(key, reference)
      }

      if (reference.kind === 'static') {
        staticKeys.add(key)
      } else if (reference.kind === 'possible') {
        possibleKeys.add(key)
      }
    }

    for (const key of staticKeys) {
      if (!possibleKeys.has(key)) {
        staticCounts.set(key, (staticCounts.get(key) ?? 0) + 1)
      }
    }
  }

  return Array.from(references, ([key, reference]): ClassReference => {
    if (reference.kind === 'unresolved') {
      return reference
    }

    return {
      ...reference,
      kind: staticCounts.get(key) === alternatives.length ? 'static' : 'possible',
    }
  }).sort(
    (left, right) =>
      left.location.range.start.offset - right.location.range.start.offset ||
      left.location.range.end.offset - right.location.range.end.offset,
  )
}
