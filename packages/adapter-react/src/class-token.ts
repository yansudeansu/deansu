import type { MappedString } from '@deansu/adapter-utils'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { ReactSource } from './source.js'

export function extractClassTokens(
  mapped: MappedString,
  startOffset: number,
  source: ReactSource,
  kind: 'static' | 'possible',
  component?: SourceLocation,
): readonly ClassReference[] | undefined {
  const references: ClassReference[] = []

  for (const match of mapped.value.matchAll(/[^\t\n\f\r ]+/g)) {
    const name = match[0]
    const first = mapped.ranges[match.index]
    const last = mapped.ranges[match.index + name.length - 1]

    if (!first || !last) {
      return undefined
    }

    references.push({
      kind,
      name,
      location: source.location(startOffset + first.startOffset, startOffset + last.endOffset),
      ...(component ? { component } : {}),
    })
  }

  return references
}
