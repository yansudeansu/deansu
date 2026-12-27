import type { Attribute } from '@angular/compiler'
import { mapAttributeValue } from '@deansu/adapter-utils'
import type { SourceLocation } from '@deansu/contracts'
import type { AngularTemplateSource } from './template-source-mapping.js'

export interface AngularAttributeValueSource {
  readonly value: string
  location(start: number, end: number): SourceLocation
  read(start: number, end: number): string
}

export function createAttributeValueSource(
  attribute: Attribute,
  source: AngularTemplateSource,
): AngularAttributeValueSource | undefined {
  const span = attribute.valueSpan

  if (!span) {
    return undefined
  }

  const startOffset = span.start.offset
  const endOffset = span.end.offset
  const raw = source.read(startOffset, endOffset)
  const value = attribute.value

  const mapped = raw === value ? undefined : mapAttributeValue(raw)

  if (mapped !== undefined && mapped.value !== value) {
    return undefined
  }

  function resolveRange(start: number, end: number): readonly [number, number] {
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > value.length ||
      start > end
    ) {
      throw new RangeError('Location is outside the Angular attribute value')
    }

    if (mapped === undefined) {
      return [startOffset + start, startOffset + end]
    }

    if (start === end) {
      const offset =
        start === value.length ? endOffset : startOffset + (mapped.ranges[start]?.startOffset ?? 0)

      return [offset, offset]
    }

    const first = mapped.ranges[start]
    const last = mapped.ranges[end - 1]

    if (!first || !last) {
      throw new RangeError('Location is outside the Angular attribute value mapping')
    }

    return [startOffset + first.startOffset, startOffset + last.endOffset]
  }

  return {
    value,
    location(start, end) {
      const [from, to] = resolveRange(start, end)

      return source.location(from, to)
    },
    read(start, end) {
      const [from, to] = resolveRange(start, end)

      return source.read(from, to)
    },
  }
}
