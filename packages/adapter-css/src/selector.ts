import type { StyleSelector } from '@deansu/contracts'
import type { Rule } from 'css-tree'

import type { CssSourceReader } from './source.js'

export function normalizeSelectors(
  prelude: Rule['prelude'],
  source: CssSourceReader,
): readonly StyleSelector[] {
  if (prelude.type !== 'SelectorList') {
    return []
  }

  return prelude.children.toArray().map((selector): StyleSelector => ({
    ...source.read(selector),
    provenance: { kind: 'authored' },
  }))
}
