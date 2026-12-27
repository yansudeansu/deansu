import type { ClassReference, SourceLocation } from '@deansu/contracts'

interface ClassTokenSource {
  readonly value: string
  location(start: number, end: number): SourceLocation
}

export function extractClassTokens(
  source: ClassTokenSource,
  kind: 'static' | 'possible',
  component?: SourceLocation,
): readonly ClassReference[] {
  return Array.from(
    source.value.matchAll(/[^\t\n\f\r ]+/g),
    ({ 0: name, index }): ClassReference => ({
      kind,
      name,
      location: source.location(index, index + name.length),
      ...(component === undefined ? {} : { component }),
    }),
  )
}
