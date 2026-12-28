import type { LiteralMap, LiteralPrimitive, TemplateLiteral } from '@angular/compiler'
import { mapJavaScriptString } from '@deansu/adapter-utils'
import type { SourceLocation } from '@deansu/contracts'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'

export interface AngularExpressionLiteralSource {
  readonly value: string
  location(start: number, end: number): SourceLocation
}

interface ExpressionSpan {
  readonly start: number
  readonly end: number
}

type LiteralMapProperty = Extract<LiteralMap['keys'][number], { kind: 'property' }>
type LiteralKind = 'unquoted' | 'string' | 'template'

function isValidSpan(span: ExpressionSpan, length: number): boolean {
  return (
    Number.isInteger(span.start) &&
    Number.isInteger(span.end) &&
    span.start >= 0 &&
    span.end >= span.start &&
    span.end <= length
  )
}

function createLiteralSource(
  value: string,
  span: ExpressionSpan,
  kind: LiteralKind,
  source: AngularAttributeValueSource,
): AngularExpressionLiteralSource | undefined {
  if (!isValidSpan(span, source.value.length)) {
    return undefined
  }

  let startOffset = span.start
  let endOffset = span.end

  if (kind !== 'unquoted') {
    const opening = source.value[startOffset]
    const closing = source.value[endOffset - 1]

    if (
      endOffset - startOffset < 2 ||
      opening !== closing ||
      (kind === 'template' ? opening !== '`' : opening !== "'" && opening !== '"')
    ) {
      return undefined
    }

    startOffset += 1
    endOffset -= 1
  }

  const raw = source.value.slice(startOffset, endOffset)

  if (kind === 'unquoted' && raw !== value) {
    return undefined
  }

  const mapped =
    raw === value
      ? undefined
      : mapJavaScriptString(raw, value, kind === 'template' ? 'template' : 'string')

  if (raw !== value && mapped === undefined) {
    return undefined
  }

  return {
    value,
    location(start, end) {
      if (!isValidSpan({ start, end }, value.length)) {
        throw new RangeError('Location is outside the Angular expression literal')
      }

      if (mapped === undefined) {
        return source.location(startOffset + start, startOffset + end)
      }

      if (start === end) {
        const offset =
          start === value.length
            ? endOffset
            : startOffset + (mapped.ranges[start]?.startOffset ?? 0)

        return source.location(offset, offset)
      }

      const first = mapped.ranges[start]
      const last = mapped.ranges[end - 1]

      if (!first || !last) {
        throw new RangeError('Location is outside the Angular expression literal mapping')
      }

      return source.location(startOffset + first.startOffset, startOffset + last.endOffset)
    },
  }
}

export function createStringLiteralSource(
  literal: LiteralPrimitive,
  source: AngularAttributeValueSource,
): AngularExpressionLiteralSource | undefined {
  if (typeof literal.value !== 'string') {
    return undefined
  }

  return createLiteralSource(literal.value, literal.span, 'string', source)
}

export function createTemplateLiteralSource(
  literal: TemplateLiteral,
  source: AngularAttributeValueSource,
): AngularExpressionLiteralSource | undefined {
  if (literal.expressions.length !== 0 || literal.elements.length !== 1) {
    return undefined
  }

  const [element] = literal.elements

  if (element === undefined) {
    return undefined
  }

  return createLiteralSource(element.text, literal.span, 'template', source)
}

export function createMapPropertySource(
  property: LiteralMapProperty,
  source: AngularAttributeValueSource,
): AngularExpressionLiteralSource | undefined {
  return createLiteralSource(
    property.key,
    property.span,
    property.quoted ? 'string' : 'unquoted',
    source,
  )
}
