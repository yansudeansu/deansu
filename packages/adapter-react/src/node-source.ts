import type { Node } from '@babel/types'
import type { SourceLocation } from '@deansu/contracts'
import type { ReactSource } from './source.js'

export function getNodeLocation(node: Node, source: ReactSource): SourceLocation | undefined {
  if (
    node.start == null ||
    node.end == null ||
    !Number.isInteger(node.start) ||
    !Number.isInteger(node.end) ||
    node.start < 0 ||
    node.end < node.start
  ) {
    return undefined
  }

  return source.location(node.start, node.end)
}

export function getNodeText(node: Node, source: ReactSource): string | undefined {
  const location = getNodeLocation(node, source)

  return location ? source.read(location.range.start.offset, location.range.end.offset) : undefined
}
