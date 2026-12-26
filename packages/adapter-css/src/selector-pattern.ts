import type { SelectorCompound, SelectorTest } from '@deansu/contracts'
import { ident, type CssNode, type Selector } from 'css-tree'

function normalizeTest(node: CssNode): SelectorTest | undefined {
  switch (node.type) {
    case 'TypeSelector':
      if (node.name.includes('|')) {
        return undefined
      }

      return node.name === '*'
        ? { kind: 'universal' }
        : { kind: 'type', name: ident.decode(node.name) }

    case 'ClassSelector':
      return {
        kind: 'class',
        name: ident.decode(node.name),
      }

    case 'IdSelector':
      return {
        kind: 'id',
        name: ident.decode(node.name),
      }

    case 'PseudoClassSelector': {
      if (node.children) {
        return undefined
      }

      const name = ident.decode(node.name).toLowerCase()

      return name === 'root' || name === 'hover' ? { kind: name } : undefined
    }

    default:
      return undefined
  }
}

/**
 * Extracts a complete pattern for supported selectors.
 *
 * Unsupported constraints invalidate the entire pattern so that
 * partial information cannot establish an incorrect match.
 */
export function extractSelectorPattern(
  selector: Selector,
): readonly SelectorCompound[] | undefined {
  const pattern: SelectorCompound[] = []

  let combinator: SelectorCompound['combinator'] = null
  let tests: SelectorTest[] = []

  for (const node of selector.children.toArray()) {
    if (node.type === 'Combinator') {
      if (tests.length === 0 || (node.name !== ' ' && node.name !== '>')) {
        return undefined
      }

      pattern.push({ combinator, tests })

      combinator = node.name === '>' ? 'child' : 'descendant'
      tests = []

      continue
    }

    const test = normalizeTest(node)

    if (!test || (node.type === 'TypeSelector' && tests.length > 0)) {
      return undefined
    }

    tests.push(test)
  }

  if (tests.length === 0) {
    return undefined
  }

  pattern.push({ combinator, tests })

  return pattern
}
