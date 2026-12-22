export type NameIndex<T> = Map<string, Map<string, readonly T[]>>

export function replaceNameIndex<T extends { readonly name: string }>(
  index: NameIndex<T>,
  uri: string,
  previous: readonly T[],
  next: readonly T[],
  keyOf: (finding: T) => string = (finding) => finding.name,
): void {
  const groups = Map.groupBy(next, keyOf)
  const affectedNames = new Set([...previous.map(keyOf), ...groups.keys()])

  affectedNames.forEach((name) => {
    const documents = index.get(name) ?? new Map<string, readonly T[]>()
    const findings = groups.get(name)

    if (findings) {
      documents.set(uri, findings)
    } else {
      documents.delete(uri)
    }

    if (documents.size === 0) {
      index.delete(name)
    } else {
      index.set(name, documents)
    }
  })
}

export function findByName<T>(index: NameIndex<T>, name: string): readonly T[] {
  const documents = index.get(name)

  return documents ? [...documents.values()].flat() : []
}
