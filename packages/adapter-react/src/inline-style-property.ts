import type { Node, ObjectExpression } from '@babel/types'
import type { InlineStyleProperty, UnresolvedInlineStyle } from '@deansu/contracts'
import { getStaticInlineStyleValue } from './inline-style-value.js'
import { getNodeLocation, getNodeText } from './node-source.js'
import type { ReactSource } from './source.js'

export function createUnresolvedInlineStyle(
  node: Node,
  source: ReactSource,
): UnresolvedInlineStyle | undefined {
  const location = getNodeLocation(node, source)
  const expression = getNodeText(node, source)

  if (!location || expression === undefined) {
    return undefined
  }

  return {
    kind: 'unresolved',
    expression,
    location,
  }
}

export function extractInlineStyleProperty(
  member: ObjectExpression['properties'][number],
  source: ReactSource,
): InlineStyleProperty | UnresolvedInlineStyle | undefined {
  if (member.type !== 'ObjectProperty' || member.computed) {
    return createUnresolvedInlineStyle(member, source)
  }

  const key = member.key

  const property =
    key.type === 'Identifier' ? key.name : key.type === 'StringLiteral' ? key.value : undefined

  if (property === undefined || (property === '__proto__' && !member.shorthand)) {
    return createUnresolvedInlineStyle(member, source)
  }

  const location = getNodeLocation(member, source)
  const propertyLocation = getNodeLocation(key, source)
  const valueLocation = getNodeLocation(member.value, source)

  if (!location || !propertyLocation || !valueLocation) {
    return createUnresolvedInlineStyle(member, source)
  }

  const base = {
    property,
    location,
    propertyLocation,
    valueLocation,
  }

  const value = getStaticInlineStyleValue(member.value)

  if (value !== undefined) {
    return {
      ...base,
      kind: 'static',
      value,
    }
  }

  const expression = getNodeText(member.value, source)

  if (expression === undefined) {
    return createUnresolvedInlineStyle(member, source)
  }

  return {
    ...base,
    kind: 'unresolved',
    expression,
  }
}
