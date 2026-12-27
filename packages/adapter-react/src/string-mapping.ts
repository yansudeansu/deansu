export interface StringSourceRange {
  readonly startOffset: number
  readonly endOffset: number
}

export interface MappedString {
  readonly value: string
  readonly ranges: readonly StringSourceRange[]
}

export function createStringMapping() {
  const parts: string[] = []
  const ranges: StringSourceRange[] = []

  return {
    append(value: string, startOffset: number, endOffset: number): void {
      parts.push(value)

      const range = { startOffset, endOffset }

      // Source offsets count UTF-16 code units, not Unicode code points.
      let remainingCodeUnits = value.length

      while (remainingCodeUnits > 0) {
        ranges.push(range)
        remainingCodeUnits--
      }
    },

    appendLiteral(value: string, startOffset: number): void {
      parts.push(value)

      for (let index = 0; index < value.length; index++) {
        ranges.push({
          startOffset: startOffset + index,
          endOffset: startOffset + index + 1,
        })
      }
    },

    finish(expectedValue: string): MappedString | undefined {
      const value = parts.join('')

      if (value !== expectedValue || ranges.length !== value.length) {
        return undefined
      }

      return { value, ranges: [...ranges] }
    },
  }
}
