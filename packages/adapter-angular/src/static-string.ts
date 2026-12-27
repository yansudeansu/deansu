import type { Node } from '@babel/types'
import { mapJavaScriptString } from '@deansu/adapter-utils'
import type { MappedSourceContent, SourceLocation } from '@deansu/contracts'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

export interface StaticString {
  readonly value: string
  readonly location: SourceLocation
  readonly contentLocation: SourceLocation
  readonly mappedContent?: MappedSourceContent
}

export function extractStaticString(node: Node, source: AngularSource): StaticString | undefined {
  if (node.type !== 'StringLiteral' && node.type !== 'TemplateLiteral') {
    return undefined
  }

  const location = getNodeLocation(node, source)

  if (!location) {
    return undefined
  }

  if (node.type === 'StringLiteral') {
    const start = location.range.start.offset + 1
    const end = location.range.end.offset - 1

    if (end < start) {
      return undefined
    }

    return createStaticString(node.value, location, source.location(start, end), source, 'string')
  }

  if (node.expressions.length !== 0 || node.quasis.length !== 1) {
    return undefined
  }

  const quasi = node.quasis[0]

  if (!quasi || typeof quasi.value.cooked !== 'string') {
    return undefined
  }

  const contentLocation = getNodeLocation(quasi, source)

  if (!contentLocation) {
    return undefined
  }

  return createStaticString(quasi.value.cooked, location, contentLocation, source, 'template')
}

function createStaticString(
  value: string,
  location: SourceLocation,
  contentLocation: SourceLocation,
  source: AngularSource,
  kind: 'string' | 'template',
): StaticString | undefined {
  const { start, end } = contentLocation.range
  const raw = source.read(start.offset, end.offset)

  if (raw === value) {
    return {
      value,
      location,
      contentLocation,
    }
  }

  const mappedContent = mapJavaScriptString(raw, value, kind)

  if (!mappedContent) {
    return undefined
  }

  return {
    value,
    location,
    contentLocation,
    mappedContent,
  }
}
