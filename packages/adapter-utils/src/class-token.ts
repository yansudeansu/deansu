import type { MappedString, StringSourceRange } from './string-mapping.js'

export interface ClassToken extends StringSourceRange {
  readonly name: string
}

export function extractClassTokens(value: string): readonly ClassToken[] {
  return Array.from(value.matchAll(/[^\t\n\f\r ]+/g), ({ 0: name, index }) => ({
    name,
    startOffset: index,
    endOffset: index + name.length,
  }))
}

export function extractMappedClassTokens(mapped: MappedString): readonly ClassToken[] | undefined {
  const tokens: ClassToken[] = []

  for (const token of extractClassTokens(mapped.value)) {
    const first = mapped.ranges[token.startOffset]
    const last = mapped.ranges[token.endOffset - 1]

    if (!first || !last) {
      return undefined
    }

    tokens.push({
      name: token.name,
      startOffset: first.startOffset,
      endOffset: last.endOffset,
    })
  }

  return tokens
}
