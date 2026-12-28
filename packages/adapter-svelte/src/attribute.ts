import type { MarkupAttribute } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { readAttributeNameRange } from './ast-location.js'
import type { SvelteSource } from './source.js'
import type { SvelteTemplateElement } from './template.js'

export function normalizeAttribute(
  attribute: AST.Attribute,
  source: SvelteSource,
): MarkupAttribute | undefined {
  const nameRange = readAttributeNameRange(attribute)
  const normalized: MarkupAttribute = {
    name: attribute.name,
    value: '',
    location: source.location(attribute.start, attribute.end),
    nameLocation: source.location(nameRange.start, nameRange.end),
  }

  if (attribute.value === true) {
    return normalized
  }

  if (!Array.isArray(attribute.value)) {
    return undefined
  }

  const nodes = attribute.value

  if (!nodes.every((node) => node.type === 'Text')) {
    return undefined
  }

  const first = nodes[0]
  const last = nodes.at(-1)

  if (!first || !last) {
    return normalized
  }

  return {
    ...normalized,
    value: nodes.map((node) => node.data).join(''),
    valueLocation: source.location(first.start, last.end),
  }
}

export function normalizeAttributes(
  element: SvelteTemplateElement,
  source: SvelteSource,
): readonly MarkupAttribute[] {
  return element.attributes.flatMap((attribute) => {
    if (attribute.type !== 'Attribute') {
      return []
    }

    const normalized = normalizeAttribute(attribute, source)

    return normalized ? [normalized] : []
  })
}
