import type { MarkupElement } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { normalizeAttributes } from './attribute.js'
import { normalizeDynamicAttributes } from './dynamic-attribute.js'
import type { SvelteSource } from './source.js'
import { collectTemplateElements } from './template.js'
import type { SvelteTemplateElement } from './template.js'

export function normalizeElement(
  element: SvelteTemplateElement,
  source: SvelteSource,
): MarkupElement {
  const dynamicAttributes = normalizeDynamicAttributes(element, source)

  return {
    origin: 'authored',
    structure: 'template',
    tagName: element.name,
    attributes: normalizeAttributes(element, source),
    ...(dynamicAttributes.length > 0 ? { dynamicAttributes } : {}),
    component: source.component,
    children: normalizeElements(element.fragment, source),
    location: source.location(element.start, element.end),
  }
}

export function normalizeElements(
  fragment: AST.Fragment,
  source: SvelteSource,
): readonly MarkupElement[] {
  return collectTemplateElements(fragment).map((element) => normalizeElement(element, source))
}
