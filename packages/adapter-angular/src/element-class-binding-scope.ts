import {
  createCssSelectorFromNode,
  CssSelector,
  SelectorMatcher,
  type Element,
} from '@angular/compiler'
import type { AngularBindingIndex } from './binding-index.js'
import type { ClassBindingScope } from './class-binding-scope.js'

/**
 * Refines established compilation-scope evidence using Angular's
 * transformed element selectors and directive matching semantics.
 */
export function resolveElementClassBindingScope(
  element: Element,
  bindingIndex: AngularBindingIndex,
  compilationScope: ClassBindingScope,
  nonBindable = false,
): ClassBindingScope {
  if (nonBindable) {
    return 'native'
  }

  if (compilationScope !== 'ng-class') {
    return compilationScope
  }

  const candidates = bindingIndex.getElements(element)
  const [candidate] = candidates

  if (candidates.length !== 1 || candidate === undefined) {
    return 'unknown'
  }

  const matcher = new SelectorMatcher<boolean>()
  matcher.addSelectables(CssSelector.parse('[ngClass]'), true)

  let applies = false

  matcher.match(createCssSelectorFromNode(candidate), (_, matched) => {
    applies = matched
  })

  return applies ? 'ng-class' : 'native'
}
