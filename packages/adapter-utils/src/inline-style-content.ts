import type { InlineStyleContent, SourceLocation } from '@deansu/contracts'
import { mapAttributeValue } from './attribute-value.js'
import { mapJavaScriptString } from './javascript-string.js'

export function createAttributeInlineStyleContent(
  raw: string,
  value: string,
  location: SourceLocation,
): InlineStyleContent | undefined {
  const mapped = mapAttributeValue(raw)

  if (mapped.value !== value) {
    return undefined
  }

  return {
    languageId: 'css',
    location,
    ...(raw === value ? {} : { mappedContent: mapped }),
  }
}

/**
 * Projects decoded JavaScript string content through an existing
 * source mapping, including mappings from template attribute entities.
 */
export function createJavaScriptInlineStyleContent(
  raw: string,
  value: string,
  kind: 'string' | 'template',
  locate: (start: number, end: number) => SourceLocation | undefined,
): InlineStyleContent | undefined {
  const mapped = raw === value ? undefined : mapJavaScriptString(raw, value, kind)

  if (raw !== value && mapped === undefined) {
    return undefined
  }

  const location = locate(0, raw.length)

  if (location === undefined) {
    return undefined
  }

  const ranges = []

  for (let index = 0; index < value.length; index += 1) {
    const range = mapped?.ranges[index] ?? {
      startOffset: index,
      endOffset: index + 1,
    }

    const projected = locate(range.startOffset, range.endOffset)

    if (projected === undefined || projected.uri !== location.uri) {
      return undefined
    }

    ranges.push({
      startOffset: projected.range.start.offset - location.range.start.offset,
      endOffset: projected.range.end.offset - location.range.start.offset,
    })
  }

  return {
    languageId: 'css',
    location,
    mappedContent: { value, ranges },
  }
}
