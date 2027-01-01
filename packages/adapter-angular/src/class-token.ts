import { extractClassTokens as tokenizeClasses } from '@deansu/adapter-utils'
import type { ClassReference, SourceLocation } from '@deansu/contracts'

export type ClassWhitespaceMode = 'css' | 'angular'

interface ClassTokenSource {
  readonly value: string
  location(start: number, end: number): SourceLocation
}

export function extractClassTokens(
  source: ClassTokenSource,
  kind: 'static' | 'possible',
  component?: SourceLocation,
  whitespaceMode: ClassWhitespaceMode = 'css',
): readonly ClassReference[] {
  const tokens =
    whitespaceMode === 'angular'
      ? Array.from(source.value.matchAll(/\S+/gu), (match) => ({
          name: match[0],
          startOffset: match.index,
          endOffset: match.index + match[0].length,
        }))
      : tokenizeClasses(source.value)

  return Array.from(tokens, ({ name, startOffset, endOffset }): ClassReference => ({
    kind,
    name,
    location: source.location(startOffset, endOffset),
    ...(component === undefined ? {} : { component }),
  }))
}
