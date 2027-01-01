function getArrayIndex(name: string): number | undefined {
  const value = Number(name)

  return Number.isInteger(value) && value >= 0 && value < 4294967295 && String(value) === name
    ? value
    : undefined
}

export function orderObjectProperties<T extends { readonly name: string }>(
  properties: Iterable<T>,
): readonly T[] {
  const indexed: T[] = []
  const named: T[] = []

  for (const property of properties) {
    if (getArrayIndex(property.name) === undefined) {
      named.push(property)
    } else {
      indexed.push(property)
    }
  }

  indexed.sort((left, right) => Number(left.name) - Number(right.name))

  return [...indexed, ...named]
}
