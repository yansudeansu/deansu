import type { Element } from '@angular/compiler'
import type { AuthoredElement } from './authored-traversal.js'

function hasNonBindableMarker(element: Element): boolean {
  return element.attrs.some((attribute) => attribute.name === 'ngNonBindable')
}

export function collectNonBindableElements(
  elements: readonly AuthoredElement[],
): ReadonlySet<Element> {
  const nonBindable = new Set<Element>()

  for (const { element, parent } of elements) {
    if (parent !== undefined && (nonBindable.has(parent) || hasNonBindableMarker(parent))) {
      nonBindable.add(element)
    }
  }

  return nonBindable
}
