import type { SourceDocument, SourceLocation, SourcePosition } from '@deansu/contracts'

function validateOffset(content: string, offset: number): void {
  if (!Number.isInteger(offset) || offset < 0 || offset > content.length) {
    throw new RangeError(`Invalid source offset: ${offset}`)
  }
}

/**
 * Converts a UTF-16 source offset into a zero-based source position.
 *
 * Supports LF, CRLF, and CR line endings.
 *
 * @throws RangeError If the offset is not a valid source offset.
 */
export function offsetToPosition(content: string, offset: number): SourcePosition {
  validateOffset(content, offset)

  const prefix = content.slice(0, offset)
  const line = prefix.split(/\r\n|\r|\n/).length - 1
  const column = prefix.length - Math.max(prefix.lastIndexOf('\n'), prefix.lastIndexOf('\r')) - 1

  return { line, column, offset }
}

/**
 * Creates a reusable source position resolver for a document.
 *
 * Line endings are indexed once, allowing subsequent position
 * lookups using binary search.
 */
export function createSourcePositionResolver(content: string): (offset: number) => SourcePosition {
  const lineStarts = Array.from(
    content.matchAll(/\r\n|\r|\n/g),
    (match) => match.index + match[0].length,
  )

  return (offset) => {
    validateOffset(content, offset)

    const lookupOffset =
      content[offset - 1] === '\r' && content[offset] === '\n' ? offset + 1 : offset

    let line = 0
    let upper = lineStarts.length
    let lineStart = 0

    while (line <= upper) {
      const middle = Math.floor((line + upper) / 2)
      const nextLineStart = lineStarts[middle]

      if (nextLineStart === undefined || nextLineStart > lookupOffset) {
        upper = middle - 1
      } else {
        line = middle + 1
        lineStart = nextLineStart
      }
    }

    return { line, column: lookupOffset - lineStart, offset }
  }
}

/**
 * Creates a reusable source location resolver for a document.
 *
 * Range start offsets are inclusive.
 * Range end offsets are exclusive.
 *
 * @throws RangeError If either offset is invalid or the range is reversed.
 */
export function createSourceLocationResolver({
  uri,
  content,
}: SourceDocument): (startOffset: number, endOffset: number) => SourceLocation {
  const resolvePosition = createSourcePositionResolver(content)

  return (startOffset, endOffset) => {
    if (startOffset > endOffset) {
      throw new RangeError(`Invalid source range: ${startOffset}..${endOffset}`)
    }

    return {
      uri,
      range: {
        start: resolvePosition(startOffset),
        end: resolvePosition(endOffset),
      },
    }
  }
}
