import type { MarkupElement } from '@deansu/contracts'
import { Namespaces, NodeTypes } from '@vue/compiler-dom'
import type { ElementNode, TemplateChildNode } from '@vue/compiler-dom'
import { normalizeAttributes } from './attribute.js'
import type { VueSource } from './source.js'

const namespaces: Readonly<Partial<Record<number, string>>> = {
  [Namespaces.HTML]: 'http://www.w3.org/1999/xhtml',
  [Namespaces.SVG]: 'http://www.w3.org/2000/svg',
  [Namespaces.MATH_ML]: 'http://www.w3.org/1998/Math/MathML',
}

export function normalizeElement(element: ElementNode, source: VueSource): MarkupElement {
  const namespace = namespaces[element.ns]

  return {
    origin: 'authored',
    tagName: element.tag,
    ...(namespace !== undefined ? { namespace } : {}),
    attributes: normalizeAttributes(element, source),
    children: normalizeElements(element.children, source),
    location: source.location(element.loc.start.offset, element.loc.end.offset),
  }
}

export function normalizeElements(
  children: readonly TemplateChildNode[],
  source: VueSource,
): readonly MarkupElement[] {
  return children
    .filter((child) => child.type === NodeTypes.ELEMENT)
    .map((element) => normalizeElement(element, source))
}
