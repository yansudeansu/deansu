import type { SelectorAttribute, SelectorCombinator, SelectorPseudo } from '@deansu/contracts'
import { ident, walk, type Selector } from 'css-tree'
import type { CssSourceReader } from './source.js'

export interface SelectorSyntax {
  readonly pseudos: readonly SelectorPseudo[]
  readonly attributes: readonly SelectorAttribute[]
  readonly combinators: readonly SelectorCombinator[]
}

export function extractSelectorSyntax(selector: Selector, source: CssSourceReader): SelectorSyntax {
  const pseudos: SelectorPseudo[] = []
  const attributes: SelectorAttribute[] = []
  const combinators: SelectorCombinator[] = []

  walk(selector, (node) => {
    if (node.type === 'PseudoClassSelector' || node.type === 'PseudoElementSelector') {
      const { text, location } = source.read(node)
      const prefixLength = node.type === 'PseudoClassSelector' ? 1 : 2
      const argumentStart = prefixLength + node.name.length

      pseudos.push({
        kind: node.type === 'PseudoClassSelector' ? 'pseudo-class' : 'pseudo-element',
        name: ident.decode(node.name).toLowerCase(),
        location,
        ...(text[argumentStart] === '(' && text.endsWith(')')
          ? {
              argument: {
                text: text.slice(argumentStart + 1, -1),
                location: source.resolveLocation(
                  location.range.start.offset + argumentStart + 1,
                  location.range.end.offset - 1,
                ),
              },
            }
          : {}),
      })
    }

    if (node.type === 'Combinator' && node.loc) {
      combinators.push({
        name: node.name,
        location: source.read(node).location,
      })
    }

    if (node.type === 'AttributeSelector') {
      attributes.push({
        name: ident.decode(node.name.name),
        location: source.read(node).location,
        matcher: node.matcher,
        value: node.value ? source.read(node.value).text : null,
        flags: node.flags,
      })
    }
  })

  return { pseudos, attributes, combinators }
}
