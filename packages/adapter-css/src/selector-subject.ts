import type { SelectorSubject } from '@deansu/contracts'
import { ident, type CssNode, type Selector } from 'css-tree'

const supportedCombinators = new Set([' ', '>', '+', '~', '||'])

const legacyPseudoElements = new Set(['before', 'after', 'first-line', 'first-letter'])

const supportedPseudoElements = new Set([
  ...legacyPseudoElements,
  'marker',
  'placeholder',
  'selection',
  'backdrop',
  'file-selector-button',
])

const supportedFunctionalPseudoClasses = new Set([
  'is',
  'not',
  'where',
  'has',
  'nth-child',
  'nth-last-child',
  'nth-of-type',
  'nth-last-of-type',
  'lang',
  'dir',
  'host',
  'host-context',
])

function isSupportedNode(node: CssNode): boolean {
  switch (node.type) {
    case 'TypeSelector':
    case 'ClassSelector':
    case 'IdSelector':
    case 'AttributeSelector':
    case 'NestingSelector':
    case 'PseudoElementSelector':
      return true

    case 'Combinator':
      return supportedCombinators.has(node.name)

    case 'PseudoClassSelector':
      return (
        !node.children ||
        supportedFunctionalPseudoClasses.has(ident.decode(node.name).toLowerCase())
      )

    default:
      return false
  }
}

function getPseudoElement(node: CssNode) {
  if (node.type !== 'PseudoElementSelector' && node.type !== 'PseudoClassSelector') {
    return undefined
  }

  const name = ident.decode(node.name).toLowerCase()

  if (node.type === 'PseudoClassSelector' && !legacyPseudoElements.has(name)) {
    return undefined
  }

  return { node, name }
}

function getUniqueName(names: readonly string[]): string | undefined {
  const unique = [...new Set(names)]

  return unique.length === 1 ? unique[0] : undefined
}

/**
 * Extracts explicit constraints from a selector's subject.
 *
 * Functional pseudo-class arguments and ancestor constraints are
 * not used to establish subject identity.
 */
export function extractSelectorSubject(selector: Selector): SelectorSubject | undefined {
  const nodes = selector.children.toArray()

  if (
    nodes.length === 0 ||
    nodes.some(
      (node, index) =>
        !isSupportedNode(node) ||
        (node.type === 'Combinator' &&
          (nodes[index - 1]?.type === 'Combinator' || index === nodes.length - 1)),
    )
  ) {
    return undefined
  }

  const lastCombinator = nodes.findLastIndex((node) => node.type === 'Combinator')
  const compound = nodes.slice(lastCombinator + 1)

  const pseudoElements = nodes.flatMap((node) => {
    const pseudoElement = getPseudoElement(node)

    return pseudoElement ? [pseudoElement] : []
  })

  if (pseudoElements.length > 1) {
    return undefined
  }

  const [pseudoElement] = pseudoElements

  if (
    pseudoElement &&
    (!supportedPseudoElements.has(pseudoElement.name) ||
      !compound.includes(pseudoElement.node) ||
      pseudoElement.node.children)
  ) {
    return undefined
  }

  const typeName = getUniqueName(
    compound.flatMap((node) =>
      node.type === 'TypeSelector' && node.name !== '*' && !node.name.includes('|')
        ? [ident.decode(node.name)]
        : [],
    ),
  )

  const id = getUniqueName(
    compound.flatMap((node) => (node.type === 'IdSelector' ? [ident.decode(node.name)] : [])),
  )

  const target =
    pseudoElement?.name ??
    (compound.some((node) => node.type === 'NestingSelector') ? undefined : null)

  return {
    ...(typeName !== undefined ? { typeName } : {}),
    ...(id !== undefined ? { id } : {}),
    ...(target !== undefined ? { pseudoElement: target } : {}),
  }
}
