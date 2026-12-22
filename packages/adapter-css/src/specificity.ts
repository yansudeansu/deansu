import type { SelectorSpecificity } from '@deansu/contracts'
import { addSpecificities, maxSpecificity } from '@deansu/core'
import {
  find,
  ident,
  type CssNode,
  type PseudoClassSelector,
  type PseudoElementSelector,
  type Selector,
  type SelectorList,
} from 'css-tree'

const ZERO_SPECIFICITY: SelectorSpecificity = [0, 0, 0]
const ID_SPECIFICITY: SelectorSpecificity = [1, 0, 0]
const CLASS_SPECIFICITY: SelectorSpecificity = [0, 1, 0]
const TYPE_SPECIFICITY: SelectorSpecificity = [0, 0, 1]

const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter'])

const COMBINATORS = new Set([' ', '>', '+', '~', '||'])
const SELECTOR_LIST_PSEUDO_CLASSES = new Set(['is', 'not', 'has', 'where'])
const NTH_PSEUDO_CLASSES = new Set([
  'nth-child',
  'nth-last-child',
  'nth-of-type',
  'nth-last-of-type',
])

function getSingleArgument(node: PseudoClassSelector | PseudoElementSelector): CssNode | undefined {
  const children = node.children?.toArray() ?? []

  return children.length === 1 ? children[0] : undefined
}

function calculateMaximumSpecificity(
  specificities: readonly (SelectorSpecificity | undefined)[],
): SelectorSpecificity | undefined {
  if (specificities.some((specificity) => specificity === undefined)) {
    return undefined
  }

  return maxSpecificity(specificities.filter((specificity) => specificity !== undefined))
}

function calculateSelectorListSpecificity(
  list: SelectorList,
  allowRelative: boolean,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  return calculateMaximumSpecificity(
    list.children
      .toArray()
      .map((node) =>
        node.type === 'Selector'
          ? calculateSpecificity(node, allowRelative, nestingSpecificity)
          : undefined,
      ),
  )
}

function calculateCompoundArgumentSpecificity(
  argument: CssNode | undefined,
  base: SelectorSpecificity,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  if (
    argument?.type !== 'Selector' ||
    argument.children.toArray().some((node) => node.type === 'Combinator')
  ) {
    return undefined
  }

  const specificity = calculateSpecificity(argument, false, nestingSpecificity)

  return specificity === undefined ? undefined : addSpecificities(base, specificity)
}

function calculateNthSpecificity(
  name: string,
  argument: CssNode | undefined,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  if (argument?.type !== 'Nth') {
    return undefined
  }

  if (!argument.selector) {
    return CLASS_SPECIFICITY
  }

  if (
    (name !== 'nth-child' && name !== 'nth-last-child') ||
    argument.selector.type !== 'SelectorList'
  ) {
    return undefined
  }

  const specificity = calculateSelectorListSpecificity(argument.selector, false, nestingSpecificity)

  return specificity === undefined ? undefined : addSpecificities(CLASS_SPECIFICITY, specificity)
}

function calculatePseudoClassSpecificity(
  node: PseudoClassSelector,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  const name = ident.decode(node.name).toLowerCase()
  const argument = getSingleArgument(node)

  if (SELECTOR_LIST_PSEUDO_CLASSES.has(name)) {
    if (argument?.type !== 'SelectorList') {
      return undefined
    }

    const specificity = calculateSelectorListSpecificity(
      argument,
      name === 'has',
      nestingSpecificity,
    )

    if (specificity === undefined) {
      return undefined
    }

    return name === 'where' ? ZERO_SPECIFICITY : specificity
  }

  if (NTH_PSEUDO_CLASSES.has(name)) {
    return calculateNthSpecificity(name, argument, nestingSpecificity)
  }

  if (name === 'host' && node.children === null) {
    return CLASS_SPECIFICITY
  }

  if (name === 'host' || name === 'host-context') {
    return calculateCompoundArgumentSpecificity(argument, CLASS_SPECIFICITY, nestingSpecificity)
  }

  if (name === 'lang') {
    return argument?.type === 'Identifier' || argument?.type === 'String'
      ? CLASS_SPECIFICITY
      : undefined
  }

  if (name === 'dir') {
    return argument?.type === 'Identifier' ? CLASS_SPECIFICITY : undefined
  }

  if (node.children !== null) {
    return undefined
  }

  return LEGACY_PSEUDO_ELEMENTS.has(name) ? TYPE_SPECIFICITY : CLASS_SPECIFICITY
}

function calculatePseudoElementSpecificity(
  node: PseudoElementSelector,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  const name = ident.decode(node.name).toLowerCase()

  if (name === 'slotted') {
    return calculateCompoundArgumentSpecificity(
      getSingleArgument(node),
      TYPE_SPECIFICITY,
      nestingSpecificity,
    )
  }

  return node.children === null ? TYPE_SPECIFICITY : undefined
}

function calculateNodeSpecificity(
  node: CssNode,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  switch (node.type) {
    case 'IdSelector':
      return ID_SPECIFICITY
    case 'ClassSelector':
    case 'AttributeSelector':
      return CLASS_SPECIFICITY
    case 'TypeSelector':
      return node.name === '*' || node.name.endsWith('|*') ? ZERO_SPECIFICITY : TYPE_SPECIFICITY
    case 'Combinator':
      return COMBINATORS.has(node.name) ? ZERO_SPECIFICITY : undefined
    case 'PseudoClassSelector':
      return calculatePseudoClassSpecificity(node, nestingSpecificity)
    case 'PseudoElementSelector':
      return calculatePseudoElementSpecificity(node, nestingSpecificity)
    case 'NestingSelector':
      return nestingSpecificity
    default:
      return undefined
  }
}

function calculateSpecificity(
  selector: Selector,
  allowRelative: boolean,
  nestingSpecificity: SelectorSpecificity | undefined,
): SelectorSpecificity | undefined {
  const nodes = selector.children.toArray()

  if (
    nodes.length === 0 ||
    (!allowRelative && nodes[0]?.type === 'Combinator') ||
    nodes.some((node, index) => {
      const next = nodes[index + 1]

      return node.type === 'Combinator' && (!next || next.type === 'Combinator')
    })
  ) {
    return undefined
  }

  return nodes.reduce<SelectorSpecificity | undefined>((total, node) => {
    const specificity = calculateNodeSpecificity(node, nestingSpecificity)

    return total === undefined || specificity === undefined
      ? undefined
      : addSpecificities(total, specificity)
  }, ZERO_SPECIFICITY)
}

/**
 * Calculates the specificity of an individual CSS selector.
 *
 * Undefined parent specificities indicate unavailable nesting context.
 * Null indicates that no enclosing style rule exists.
 *
 * An undefined result indicates unsupported or unresolved specificity.
 */
export function calculateSelectorSpecificity(
  selector: Selector,
  parentSpecificities?: readonly (SelectorSpecificity | undefined)[] | null,
): SelectorSpecificity | undefined {
  const nested = parentSpecificities !== undefined && parentSpecificities !== null

  const nestingSpecificity =
    parentSpecificities === null
      ? ZERO_SPECIFICITY
      : parentSpecificities === undefined
        ? undefined
        : calculateMaximumSpecificity(parentSpecificities)

  const specificity = calculateSpecificity(selector, nested, nestingSpecificity)

  if (specificity === undefined || !nested) {
    return specificity
  }

  const startsWithCombinator = selector.children.toArray()[0]?.type === 'Combinator'
  const containsNestingSelector = find(selector, (node) => node.type === 'NestingSelector')

  if (startsWithCombinator || !containsNestingSelector) {
    return nestingSpecificity === undefined
      ? undefined
      : addSpecificities(nestingSpecificity, specificity)
  }

  return specificity
}
