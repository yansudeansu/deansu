import type {
  SelectorAttributeCaseSensitivity,
  SelectorAttributeTest,
  SelectorCompound,
  SelectorFunctionalTest,
  SelectorSiblingSelection,
  SelectorStructuralTest,
  SelectorTest,
  SourceLocation,
} from '@deansu/contracts'
import { find, ident, type AttributeSelector, type CssNode, type Selector } from 'css-tree'

import { normalizePositionFormula } from './selector-position.js'
import type { CssSourceReader } from './source.js'

const maxFunctionalDepth = 32
const maxNormalizationOperations = 65536

interface NormalizationBudget {
  remaining: number
  readonly source?: CssSourceReader
  readonly parentPatterns?: readonly (readonly SelectorCompound[])[]
}

function readNodeLocation(node: CssNode, source?: CssSourceReader): SourceLocation | undefined {
  return source && node.loc
    ? source.resolveLocation(node.loc.start.offset, node.loc.end.offset)
    : undefined
}

function createCompound(
  combinator: SelectorCompound['combinator'],
  tests: readonly SelectorTest[],
  combinatorLocation: SourceLocation | undefined,
  source?: CssSourceReader,
): SelectorCompound {
  const first = tests[0]?.location
  const last = tests.at(-1)?.location

  const location =
    source && first && last
      ? source.resolveLocation(first.range.start.offset, last.range.end.offset)
      : undefined

  return {
    combinator,
    tests,
    ...(location ? { location } : {}),
    ...(combinatorLocation ? { combinatorLocation } : {}),
  }
}

function normalizeAttributeTest(node: AttributeSelector): SelectorAttributeTest | undefined {
  if (node.name.name.includes('|')) {
    return undefined
  }

  const name = ident.decode(node.name.name)

  if (node.matcher === null) {
    return node.value === null && node.flags === null
      ? { kind: 'attribute', name, operator: null }
      : undefined
  }

  const operator = node.matcher

  if (
    operator !== '=' &&
    operator !== '~=' &&
    operator !== '|=' &&
    operator !== '^=' &&
    operator !== '$=' &&
    operator !== '*='
  ) {
    return undefined
  }

  let caseSensitivity: SelectorAttributeCaseSensitivity

  switch (node.flags?.toLowerCase()) {
    case undefined:
      caseSensitivity = 'default'
      break

    case 'i':
      caseSensitivity = 'ascii-insensitive'
      break

    case 's':
      caseSensitivity = 'sensitive'
      break

    default:
      return undefined
  }

  const value =
    node.value?.type === 'Identifier'
      ? ident.decode(node.value.name)
      : node.value?.type === 'String'
        ? node.value.value
        : undefined

  if (value === undefined) {
    return undefined
  }

  return {
    kind: 'attribute',
    name,
    operator,
    value,
    caseSensitivity,
  }
}

function normalizeFunctionalTest(
  node: Extract<CssNode, { type: 'PseudoClassSelector' }>,
  depth: number,
  budget: NormalizationBudget,
): SelectorFunctionalTest | undefined {
  const name = ident.decode(node.name).toLowerCase()

  if ((name !== 'is' && name !== 'where' && name !== 'not') || depth >= maxFunctionalDepth) {
    return undefined
  }

  const children = node.children?.toArray()
  const list = children?.[0]

  if (children?.length !== 1 || list?.type !== 'SelectorList') {
    return undefined
  }

  const selectors = normalizeSelectorList(list, depth, budget)

  return selectors ? { kind: 'functional', name, selectors } : undefined
}

function normalizeSelectorList(
  list: Extract<CssNode, { type: 'SelectorList' }>,
  depth: number,
  budget: NormalizationBudget,
): readonly (readonly SelectorCompound[])[] | undefined {
  if (depth >= maxFunctionalDepth) {
    return undefined
  }

  const selectors: (readonly SelectorCompound[])[] = []

  for (const argument of list.children.toArray()) {
    if (argument.type !== 'Selector') {
      return undefined
    }

    const pattern = normalizeSelectorPattern(argument, depth + 1, budget)

    if (!pattern) {
      return undefined
    }

    selectors.push(pattern)
  }

  return selectors.length ? selectors : undefined
}

function normalizeStructuralTest(
  node: Extract<CssNode, { type: 'PseudoClassSelector' }>,
  depth: number,
  budget: NormalizationBudget,
): SelectorStructuralTest | undefined {
  const name = ident.decode(node.name).toLowerCase()

  let selection: SelectorSiblingSelection = name.endsWith('-of-type')
    ? { kind: 'same-type' }
    : { kind: 'all' }

  switch (name) {
    case 'only-child':
    case 'only-of-type':
      return node.children === null
        ? {
            kind: 'structural',
            selection,
            constraint: { kind: 'only' },
          }
        : undefined

    case 'first-child':
    case 'first-of-type':
    case 'last-child':
    case 'last-of-type':
      return node.children === null
        ? {
            kind: 'structural',
            selection,
            constraint: {
              kind: 'position',
              direction: name.startsWith('last-') ? 'reverse' : 'forward',
              a: 0,
              b: 1,
            },
          }
        : undefined

    case 'nth-child':
    case 'nth-last-child':
    case 'nth-of-type':
    case 'nth-last-of-type': {
      const children = node.children?.toArray()
      const nth = children?.[0]

      if (children?.length !== 1 || nth?.type !== 'Nth') {
        return undefined
      }

      const formula = normalizePositionFormula(nth.nth)

      if (!formula) {
        return undefined
      }

      if (nth.selector !== null) {
        if (selection.kind !== 'all') {
          return undefined
        }

        const selectors = normalizeSelectorList(nth.selector, depth, budget)

        if (!selectors) {
          return undefined
        }

        selection = { kind: 'filtered', selectors }
      }

      return {
        kind: 'structural',
        selection,
        constraint: {
          kind: 'position',
          direction: name.startsWith('nth-last-') ? 'reverse' : 'forward',
          ...formula,
        },
      }
    }

    default:
      return undefined
  }
}

function consumePatternBudget(
  pattern: readonly SelectorCompound[],
  depth: number,
  budget: NormalizationBudget,
): boolean {
  for (const compound of pattern) {
    for (const test of compound.tests) {
      if (budget.remaining === 0) {
        return false
      }

      budget.remaining -= 1

      const selectors =
        test.kind === 'functional'
          ? test.selectors
          : test.kind === 'structural' && test.selection.kind === 'filtered'
            ? test.selection.selectors
            : undefined

      if (
        selectors &&
        (depth >= maxFunctionalDepth ||
          !selectors.every((selector) => consumePatternBudget(selector, depth + 1, budget)))
      ) {
        return false
      }
    }
  }

  return true
}

function normalizeNestingTest(
  depth: number,
  budget: NormalizationBudget,
): SelectorFunctionalTest | undefined {
  const selectors = budget.parentPatterns

  if (
    !selectors?.length ||
    depth >= maxFunctionalDepth ||
    !selectors.every((selector) => consumePatternBudget(selector, depth + 1, budget))
  ) {
    return undefined
  }

  return { kind: 'functional', name: 'is', selectors }
}

function normalizeTest(
  node: CssNode,
  depth: number,
  budget: NormalizationBudget,
): SelectorTest | undefined {
  switch (node.type) {
    case 'NestingSelector':
      return normalizeNestingTest(depth, budget)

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

    case 'AttributeSelector':
      return normalizeAttributeTest(node)

    case 'PseudoClassSelector': {
      const structural = normalizeStructuralTest(node, depth, budget)

      if (structural) {
        return structural
      }

      if (node.children) {
        return normalizeFunctionalTest(node, depth, budget)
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
  source?: CssSourceReader,
  parentPatterns?: readonly (readonly SelectorCompound[] | undefined)[],
): readonly SelectorCompound[] | undefined {
  if (
    parentPatterns !== undefined &&
    (parentPatterns.length === 0 || parentPatterns.some((pattern) => !pattern?.length))
  ) {
    return undefined
  }

  return normalizeSelectorPattern(selector, 0, {
    remaining: maxNormalizationOperations,
    ...(source ? { source } : {}),
    ...(parentPatterns
      ? { parentPatterns: parentPatterns.filter((pattern) => pattern !== undefined) }
      : {}),
  })
}

function normalizeSelectorPattern(
  selector: Selector,
  depth: number,
  budget: NormalizationBudget,
): readonly SelectorCompound[] | undefined {
  const pattern: SelectorCompound[] = []

  const source = budget.source
  let combinator: SelectorCompound['combinator'] = null
  let combinatorLocation: SourceLocation | undefined
  let tests: SelectorTest[] = []
  const nodes = selector.children.toArray()

  if (
    depth === 0 &&
    budget.parentPatterns &&
    (nodes[0]?.type === 'Combinator' || !find(selector, (node) => node.type === 'NestingSelector'))
  ) {
    if (nodes.length === 0 || budget.remaining === 0) {
      return undefined
    }

    budget.remaining -= 1

    const parent = normalizeNestingTest(depth, budget)

    if (!parent) {
      return undefined
    }

    if (nodes[0]?.type === 'Combinator') {
      tests.push(parent)
    } else {
      pattern.push(createCompound(null, [parent], undefined, source))
      combinator = 'descendant'
    }
  }

  for (const node of nodes) {
    if (budget.remaining === 0) {
      return undefined
    }

    budget.remaining -= 1

    if (node.type === 'Combinator') {
      if (tests.length === 0) {
        return undefined
      }

      let nextCombinator: SelectorCompound['combinator']

      switch (node.name) {
        case ' ':
          nextCombinator = 'descendant'
          break

        case '>':
          nextCombinator = 'child'
          break

        case '+':
          nextCombinator = 'adjacent-sibling'
          break

        case '~':
          nextCombinator = 'subsequent-sibling'
          break

        default:
          return undefined
      }

      pattern.push(createCompound(combinator, tests, combinatorLocation, source))

      combinator = nextCombinator
      combinatorLocation = readNodeLocation(node, source)
      tests = []

      continue
    }

    const test = normalizeTest(node, depth, budget)

    if (!test || (node.type === 'TypeSelector' && tests.length > 0)) {
      return undefined
    }

    const location = readNodeLocation(node, source)

    if (
      source &&
      location &&
      tests.length === 0 &&
      combinator === 'descendant' &&
      !combinatorLocation
    ) {
      const previous = pattern.at(-1)?.location

      if (previous && previous.range.end.offset < location.range.start.offset) {
        combinatorLocation = source.resolveLocation(
          previous.range.end.offset,
          location.range.start.offset,
        )
      }
    }

    tests.push(location ? { ...test, location } : test)
  }

  if (tests.length === 0) {
    return undefined
  }

  pattern.push(createCompound(combinator, tests, combinatorLocation, source))

  return pattern
}
