import type { MarkupElement } from '@deansu/contracts'
import { asciiLowercase } from './ascii.js'

/**
 * Returns preceding element siblings in document order.
 *
 * An undefined result means the supplied parent-child
 * relationship could not be established.
 */
export function getPrecedingSiblings(
  parent: MarkupElement,
  element: MarkupElement,
): readonly MarkupElement[] | undefined {
  const index = parent.children.indexOf(element)

  if (index === -1 || parent.children.lastIndexOf(element) !== index) {
    return undefined
  }

  return parent.children.slice(0, index)
}

const htmlNamespace = 'http://www.w3.org/1999/xhtml'

/**
 * Returns the inclusive element sibling group for an established
 * document path, including the inspected element itself.
 */
export function getInclusiveSiblings(
  path: readonly MarkupElement[],
): readonly MarkupElement[] | undefined {
  const element = path.at(-1)

  if (!element || new Set(path).size !== path.length) {
    return undefined
  }

  for (let index = 1; index < path.length; index += 1) {
    const parent = path[index - 1]
    const child = path[index]

    if (
      !parent ||
      !child ||
      !parent.children.includes(child) ||
      new Set(parent.children).size !== parent.children.length
    ) {
      return undefined
    }
  }

  if (path.length === 1) {
    return [element]
  }

  return path.at(-2)?.children
}

/**
 * Compares expanded element names for structural type selection.
 *
 * Missing namespaces follow the existing HTML document matching
 * convention. Foreign element names remain case-sensitive.
 */
export function haveSameElementType(first: MarkupElement, second: MarkupElement): boolean {
  const firstNamespace = first.namespace ?? htmlNamespace
  const secondNamespace = second.namespace ?? htmlNamespace

  if (firstNamespace !== secondNamespace) {
    return false
  }

  if (firstNamespace === htmlNamespace) {
    return asciiLowercase(first.tagName) === asciiLowercase(second.tagName)
  }

  return first.tagName === second.tagName
}
