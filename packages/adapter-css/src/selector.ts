import type { SelectorSpecificity, StyleSelector } from '@deansu/contracts'
import type { Rule } from 'css-tree'

import type { CssSourceReader } from './source.js'
import { calculateSelectorSpecificity } from './specificity.js'

export function normalizeSelectors(
  prelude: Rule['prelude'],
  source: CssSourceReader,
  parentSpecificities: readonly (SelectorSpecificity | undefined)[] | null = null,
): readonly StyleSelector[] {
  if (prelude.type !== 'SelectorList') {
    return []
  }

  return prelude.children.toArray().map((selector): StyleSelector => {
    const specificity =
      selector.type === 'Selector'
        ? calculateSelectorSpecificity(selector, parentSpecificities)
        : undefined

    return {
      ...source.read(selector),
      ...(specificity !== undefined ? { specificity } : {}),
      provenance: { kind: 'authored' },
    }
  })
}
