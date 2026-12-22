import type { SourcePosition } from '@deansu/contracts'

/**
 * Converts a UTF-16 source offset into a zero-based source position.
 *
 * Supports LF, CRLF, and CR line endings.
 *
 * @throws RangeError If the offset is not a valid source offset.
 */
export function offsetToPosition(content: string, offset: number): SourcePosition {
  if (!Number.isInteger(offset) || offset < 0 || offset > content.length) {
    throw new RangeError(`Invalid source offset: ${offset}`)
  }

  const prefix = content.slice(0, offset)
  const line = prefix.split(/\r\n|\r|\n/).length - 1
  const column = prefix.length - Math.max(prefix.lastIndexOf('\n'), prefix.lastIndexOf('\r')) - 1

  return { line, column, offset }
}
