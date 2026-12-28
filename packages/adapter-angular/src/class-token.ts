import { extractClassTokens as tokenizeClasses } from '@deansu/adapter-utils'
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
    tokenizeClasses(source.value),
    ({ name, startOffset, endOffset }): ClassReference => ({
      kind,
      name,
      location: source.location(startOffset, endOffset),
      ...(component === undefined ? {} : { component }),
    }),
  )
}
