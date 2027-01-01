import { TmplAstElement, type Element } from '@angular/compiler'
import type { AngularBindingIndex } from './binding-index.js'

/**
 * Resolves the compiler-normalized static class prefix used by
 * native styling and intercepted class inputs.
 *
 * Null represents an absent prefix, an empty string represents
 * an established empty prefix, and undefined represents
 * insufficient evidence.
 */
export function resolveStaticClassPrefix(
  element: Element,
  bindingIndex: AngularBindingIndex,
): string | null | undefined {
  const candidates = bindingIndex.getElements(element)
  const [candidate] = candidates

  if (candidates.length !== 1 || !(candidate instanceof TmplAstElement)) {
    return undefined
  }

  if (candidate.name === 'ng-container' || candidate.name === 'ng-content') {
    return undefined
  }

  const classes = candidate.attributes.filter((attribute) => attribute.name === 'class')

  if (classes.length === 0) {
    return null
  }

  return classes.flatMap((attribute) => attribute.value.trim().split(/\s+/g)).join(' ')
}
