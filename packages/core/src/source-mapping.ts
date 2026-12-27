import type { MappedSourceContent, SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from './source.js'

/**
 * Maps locations from an unchanged source fragment back to its
 * original document.
 *
 * This supports contiguous embedded source ranges, not transformed
 * source or compiler-generated source maps.
 */
export function createEmbeddedSourceLocationMapper(
  document: SourceDocument,
  fragment: SourceDocument,
  location: SourceLocation,
): (location: SourceLocation) => SourceLocation {
  const resolveLocation = createSourceLocationResolver(document)
  const { start, end } = location.range

  if (location.uri !== document.uri) {
    throw new Error('Embedded source belongs to a different document')
  }

  resolveLocation(start.offset, end.offset)

  if (document.content.slice(start.offset, end.offset) !== fragment.content) {
    throw new Error('Embedded source does not match the original document')
  }

  return (fragmentLocation) => {
    if (fragmentLocation.uri !== fragment.uri) {
      throw new Error('Location belongs to a different source fragment')
    }

    const { start: fragmentStart, end: fragmentEnd } = fragmentLocation.range

    if (
      !Number.isInteger(fragmentStart.offset) ||
      !Number.isInteger(fragmentEnd.offset) ||
      fragmentStart.offset < 0 ||
      fragmentEnd.offset > fragment.content.length ||
      fragmentStart.offset > fragmentEnd.offset
    ) {
      throw new RangeError('Location is outside the embedded source range')
    }

    return resolveLocation(start.offset + fragmentStart.offset, start.offset + fragmentEnd.offset)
  }
}

/**
 * Maps decoded source fragment locations back to their authored source.
 *
 * Nonempty ranges include the complete authored ranges of their first
 * and last decoded UTF-16 code units.
 *
 * Empty ranges are anchored to the following authored character,
 * the authored block end at EOF, or the block start for empty content.
 */
export function createMappedSourceLocationMapper(
  document: SourceDocument,
  fragment: SourceDocument,
  location: SourceLocation,
  mappedContent: MappedSourceContent,
): (location: SourceLocation) => SourceLocation {
  const resolveLocation = createSourceLocationResolver(document)
  const { start, end } = location.range

  if (location.uri !== document.uri) {
    throw new Error('Embedded source belongs to a different document')
  }

  resolveLocation(start.offset, end.offset)

  if (fragment.content !== mappedContent.value) {
    throw new Error('Embedded source does not match the decoded content')
  }

  const { ranges } = mappedContent
  const authoredLength = end.offset - start.offset

  if (ranges.length !== fragment.content.length) {
    throw new RangeError('Decoded source mapping length does not match the fragment')
  }

  let previousStart = 0
  let previousEnd = 0

  for (const range of ranges) {
    const { startOffset, endOffset } = range

    if (
      !Number.isInteger(startOffset) ||
      !Number.isInteger(endOffset) ||
      startOffset < 0 ||
      endOffset > authoredLength ||
      startOffset >= endOffset
    ) {
      throw new RangeError('Invalid decoded source mapping range')
    }

    if (startOffset < previousEnd && (startOffset !== previousStart || endOffset !== previousEnd)) {
      throw new RangeError('Decoded source mapping ranges are out of order or overlap')
    }

    previousStart = startOffset
    previousEnd = endOffset
  }

  return (fragmentLocation) => {
    if (fragmentLocation.uri !== fragment.uri) {
      throw new Error('Location belongs to a different source fragment')
    }

    const { start: fragmentStart, end: fragmentEnd } = fragmentLocation.range
    const startOffset = fragmentStart.offset
    const endOffset = fragmentEnd.offset

    if (
      !Number.isInteger(startOffset) ||
      !Number.isInteger(endOffset) ||
      startOffset < 0 ||
      endOffset > fragment.content.length ||
      startOffset > endOffset
    ) {
      throw new RangeError('Location is outside the embedded source range')
    }

    if (startOffset === endOffset) {
      const offset =
        ranges.length === 0
          ? start.offset
          : startOffset === ranges.length
            ? end.offset
            : start.offset + (ranges[startOffset]?.startOffset ?? 0)

      return resolveLocation(offset, offset)
    }

    const first = ranges[startOffset]
    const last = ranges[endOffset - 1]

    if (!first || !last) {
      throw new RangeError('Location is outside the decoded source mapping')
    }

    return resolveLocation(start.offset + first.startOffset, start.offset + last.endOffset)
  }
}
