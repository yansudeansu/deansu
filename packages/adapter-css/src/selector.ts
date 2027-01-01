import type { SelectorSpecificity, StyleSelector } from '@deansu/contracts'
import type { Rule } from 'css-tree'
import { extractSelectorPattern } from './selector-pattern.js'
import { extractSelectorSubject } from './selector-subject.js'
import { extractSelectorSyntax } from './selector-syntax.js'
import type { CssSourceReader } from './source.js'
import { calculateSelectorSpecificity } from './specificity.js'

export function normalizeSelectors(
  prelude: Rule['prelude'],
  source: CssSourceReader,
  parentSpecificities: readonly (SelectorSpecificity | undefined)[] | null = null,
  includeSelectorPatterns = false,
  parentPatterns?: readonly StyleSelector['pattern'][],
): readonly StyleSelector[] {
  if (prelude.type !== 'SelectorList') {
    return []
  }

  return prelude.children.toArray().map((selector): StyleSelector => {
    const specificity =
      selector.type === 'Selector'
        ? calculateSelectorSpecificity(selector, parentSpecificities)
        : undefined

    const subject =
      selector.type === 'Selector' && specificity !== undefined
        ? extractSelectorSubject(selector)
        : undefined

    const pattern =
      includeSelectorPatterns &&
      (parentSpecificities === null || parentPatterns !== undefined) &&
      selector.type === 'Selector' &&
      specificity !== undefined
        ? extractSelectorPattern(selector, source, parentPatterns)
        : undefined

    return {
      ...source.read(selector),
      ...(selector.type === 'Selector' ? extractSelectorSyntax(selector, source) : {}),
      ...(pattern ? { pattern } : {}),
      ...(specificity !== undefined ? { specificity } : {}),
      ...(subject !== undefined ? { subject } : {}),
      provenance: { kind: 'authored' },
    }
  })
}
