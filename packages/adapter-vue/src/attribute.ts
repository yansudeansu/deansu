import type { MarkupAttribute } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { AttributeNode, ElementNode } from '@vue/compiler-dom'
import type { VueSource } from './source.js'

export function normalizeAttribute(attribute: AttributeNode, source: VueSource): MarkupAttribute {
  const normalized: MarkupAttribute = {
    name: attribute.name,
    value: attribute.value?.content ?? '',
    location: source.location(attribute.loc.start.offset, attribute.loc.end.offset),
    nameLocation: source.location(attribute.nameLoc.start.offset, attribute.nameLoc.end.offset),
  }

  if (!attribute.value) {
    return normalized
  }

  const { start, end } = attribute.value.loc
  const raw = source.read(start.offset, end.offset)
  const quote = raw[0]
  const quoted = quote === '"' || quote === "'"

  return {
    ...normalized,
    valueLocation: source.location(
      start.offset + (quoted ? 1 : 0),
      end.offset - (quoted && raw.length > 1 && raw.endsWith(quote) ? 1 : 0),
    ),
  }
}

export function normalizeAttributes(
  element: ElementNode,
  source: VueSource,
): readonly MarkupAttribute[] {
  return element.props
    .filter((property) => property.type === NodeTypes.ATTRIBUTE)
    .map((attribute) => normalizeAttribute(attribute, source))
}
