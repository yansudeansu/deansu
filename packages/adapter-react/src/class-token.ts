import { extractMappedClassTokens, type MappedString } from '@deansu/adapter-utils'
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

  const tokens = extractMappedClassTokens(mapped)

  if (!tokens) {
    return undefined
  }

  for (const { name, startOffset: start, endOffset: end } of tokens) {
    references.push({
      kind,
      name,
      location: source.location(startOffset + start, startOffset + end),
      ...(component ? { component } : {}),
    })
  }

  return references
}
