import type { MarkupElement, SourceLocation } from '@deansu/contracts'
import { Namespaces, NodeTypes } from '@vue/compiler-dom'
import type { ElementNode, TemplateChildNode } from '@vue/compiler-dom'
import { normalizeAttributes } from './attribute.js'
import { normalizeDynamicAttributes } from './dynamic-attribute.js'
import type { VueSource } from './source.js'

const namespaces: Readonly<Partial<Record<number, string>>> = {
  [Namespaces.HTML]: 'http://www.w3.org/1999/xhtml',
  [Namespaces.SVG]: 'http://www.w3.org/2000/svg',
  [Namespaces.MATH_ML]: 'http://www.w3.org/1998/Math/MathML',
}

export function normalizeElement(
  element: ElementNode,
  source: VueSource,
  component?: SourceLocation,
): MarkupElement {
  const namespace = namespaces[element.ns]
  const dynamicAttributes = normalizeDynamicAttributes(element, source)

  return {
    origin: 'authored',
    tagName: element.tag,
    ...(namespace !== undefined ? { namespace } : {}),
    attributes: normalizeAttributes(element, source),
    ...(dynamicAttributes.length > 0 ? { dynamicAttributes } : {}),
    ...(component ? { component } : {}),
    children: normalizeElements(element.children, source, component),
    location: source.location(element.loc.start.offset, element.loc.end.offset),
  }
}

export function normalizeElements(
  children: readonly TemplateChildNode[],
  source: VueSource,
  component?: SourceLocation,
): readonly MarkupElement[] {
  return children
    .filter((child) => child.type === NodeTypes.ELEMENT)
    .map((element) => normalizeElement(element, source, component))
}
