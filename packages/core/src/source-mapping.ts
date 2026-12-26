import type { SourceDocument, SourceLocation } from '@deansu/contracts'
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
