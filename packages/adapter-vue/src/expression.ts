import { parseExpression } from '@babel/parser'
import type { Expression } from '@babel/types'
import { mapAttributeValue } from '@deansu/adapter-utils'
import type { MappedString } from '@deansu/adapter-utils'
import type { SourceLocation } from '@deansu/contracts'
import type { VueSource } from './source.js'

export interface VueExpression {
  readonly ast: Expression
  readonly mapped: MappedString
  readonly read: (location: SourceLocation) => string
  readonly location: (start: number, end: number) => SourceLocation | undefined
}

export function parseVueExpression(
  raw: string,
  startOffset: number,
  source: VueSource,
): VueExpression | undefined {
  const mapped = mapAttributeValue(raw)

  let ast: Expression

  try {
    ast = parseExpression(mapped.value, {
      plugins: ['typescript'],
      attachComment: false,
      createParenthesizedExpressions: true,
    })
  } catch {
    return undefined
  }

  return {
    ast,
    mapped,
    read(location) {
      return source.read(location.range.start.offset, location.range.end.offset)
    },
    location(start, end) {
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end <= start ||
        end > mapped.value.length
      ) {
        return undefined
      }

      const first = mapped.ranges[start]
      const last = mapped.ranges[end - 1]

      if (!first || !last) {
        return undefined
      }

      return source.location(startOffset + first.startOffset, startOffset + last.endOffset)
    },
  }
}
