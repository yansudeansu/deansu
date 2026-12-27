import type { JSXElement } from '@babel/types'
import type { MarkupElement, SourceLocation } from '@deansu/contracts'
import { normalizeAttributes } from './attribute.js'
import { getJSXName } from './name.js'
import { getNodeLocation } from './node-source.js'
import type { ReactSource } from './source.js'

export function normalizeElement(
  node: JSXElement,
  source: ReactSource,
  children: readonly MarkupElement[],
  component?: SourceLocation,
): MarkupElement | undefined {
  const location = getNodeLocation(node, source)

  if (!location) {
    return undefined
  }

  const startTagLocation = getNodeLocation(node.openingElement, source)
  const endTagLocation = node.closingElement
    ? getNodeLocation(node.closingElement, source)
    : undefined

  const { attributes, dynamicAttributes } = normalizeAttributes(node.openingElement, source)

  return {
    origin: 'authored',
    structure: 'template',
    tagName: getJSXName(node.openingElement.name),
    location,
    attributes,
    dynamicAttributes,
    children,
    ...(startTagLocation ? { startTagLocation } : {}),
    ...(endTagLocation ? { endTagLocation } : {}),
    ...(component ? { component } : {}),
  }
}
