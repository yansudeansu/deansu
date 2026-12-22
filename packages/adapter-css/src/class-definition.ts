import type { ClassDefinition, StyleScope } from '@deansu/contracts'
import { ident, walk, type Rule } from 'css-tree'

import type { CssSourceReader } from './source.js'

export function extractClassDefinitions(
  prelude: Rule['prelude'],
  source: CssSourceReader,
  scopes: readonly StyleScope[],
): readonly ClassDefinition[] {
  if (prelude.type !== 'SelectorList') {
    return []
  }

  return prelude.children.toArray().flatMap((selector) => {
    if (selector.type !== 'Selector') {
      return []
    }

    const selectorLocation = source.read(selector).location
    const definitions: ClassDefinition[] = []

    walk(selector, (node) => {
      if (node.type !== 'ClassSelector') {
        return
      }

      definitions.push({
        name: ident.decode(node.name),
        location: source.read(node).location,
        selectorLocation,
        scopes,
        provenance: { kind: 'authored' },
      })
    })

    return definitions
  })
}
