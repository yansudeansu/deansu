import type {
  MarkupElement,
  SelectorCompound,
  SelectorSiblingSelection,
  SelectorTest,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchSelectorPattern } from '../src/selector-match.js'

function element(
  tagName: string,
  attributes: Record<string, string> = {},
  children: readonly MarkupElement[] = [],
): MarkupElement {
  return {
    origin: 'implicit',
    tagName,
    namespace: 'http://www.w3.org/1999/xhtml',
    attributes: Object.entries(attributes).map(([name, value]) => ({
      name,
      value,
    })),
    children,
  }
}

function compound(
  combinator: SelectorCompound['combinator'],
  ...tests: SelectorTest[]
): SelectorCompound {
  return { combinator, tests }
}

function pattern(...tests: SelectorTest[]): readonly SelectorCompound[] {
  return [compound(null, ...tests)]
}

function classPattern(name: string): readonly SelectorCompound[] {
  return pattern({ kind: 'class', name })
}

function filtered(...selectors: (readonly SelectorCompound[])[]): SelectorSiblingSelection {
  return { kind: 'filtered', selectors }
}

function position(
  a: number,
  b: number,
  direction: 'forward' | 'reverse' = 'forward',
  selection: SelectorSiblingSelection = { kind: 'all' },
): SelectorTest {
  return {
    kind: 'structural',
    selection,
    constraint: { kind: 'position', direction, a, b },
  }
}

function only(selection: SelectorSiblingSelection = { kind: 'all' }): SelectorTest {
  return {
    kind: 'structural',
    selection,
    constraint: { kind: 'only' },
  }
}

function negate(test: SelectorTest): SelectorTest {
  return {
    kind: 'functional',
    name: 'not',
    selectors: [pattern(test)],
  }
}

function paths(...children: MarkupElement[]): MarkupElement[][] {
  const body = element('body', {}, children)
  const html = element('html', {}, [body])

  return children.map((child) => [html, body, child])
}

const first = element('p', { class: 'card' })
const heading = element('h2', { class: 'heading' })
const target = element('p', { class: 'card' })
const disabled = element('p', { class: 'card disabled' })
const panel = element('section', { class: 'panel' })
const body = element('body', {}, [first, heading, target, disabled, panel])
const html = element('html', {}, [body])

const targetPath = [html, body, target]
const sameType: SelectorSiblingSelection = { kind: 'same-type' }
const cards = filtered(classPattern('card'))

function match(test: SelectorTest, path: readonly MarkupElement[] = targetPath) {
  return matchSelectorPattern(pattern(test), path)
}

describe('Structural child matching', () => {
  it('matches only the first child', () => {
    expect(match(position(0, 1), [html, body, first])).toBe('match')
    expect(match(position(0, 1))).toBe('no-match')
  })

  it('matches only the last child', () => {
    const test = position(0, 1, 'reverse')

    expect(match(test, [html, body, panel])).toBe('match')
    expect(match(test)).toBe('no-match')
  })

  it('matches an only child', () => {
    expect(match(only(), [html, body])).toBe('match')
    expect(match(only())).toBe('no-match')
  })

  it.each([
    [0, 3, 'match'],
    [0, 2, 'no-match'],
    [2, 1, 'match'],
    [2, 0, 'no-match'],
    [1, 0, 'match'],
    [-1, 3, 'match'],
    [-1, 2, 'no-match'],
    [3, -3, 'match'],
    [0, 0, 'no-match'],
    [0, -1, 'no-match'],
  ] as const)('evaluates forward formula a=%s b=%s', (a, b, expected) => {
    expect(match(position(a, b))).toBe(expected)
  })

  it.each([
    [0, 3, 'match'],
    [0, 2, 'no-match'],
    [2, 1, 'match'],
    [2, 0, 'no-match'],
    [-1, 3, 'match'],
    [-1, 2, 'no-match'],
  ] as const)('evaluates reverse formula a=%s b=%s', (a, b, expected) => {
    expect(match(position(a, b, 'reverse'))).toBe(expected)
  })

  it('treats the document root as its own inclusive sibling', () => {
    expect(match(position(0, 1), [html])).toBe('match')
    expect(match(position(0, 1, 'reverse'), [html])).toBe('match')
    expect(match(only(), [html])).toBe('match')
    expect(match(position(0, 2), [html])).toBe('no-match')
  })
})

describe('Structural same-type matching', () => {
  it('matches the first element of a type', () => {
    const test = position(0, 1, 'forward', sameType)

    expect(match(test, [html, body, first])).toBe('match')
    expect(match(test)).toBe('no-match')
  })

  it('matches the last element of a type', () => {
    const test = position(0, 1, 'reverse', sameType)

    expect(match(test, [html, body, disabled])).toBe('match')
    expect(match(test)).toBe('no-match')
  })

  it('matches an element with no siblings of the same type', () => {
    expect(match(only(sameType), [html, body, heading])).toBe('match')
    expect(match(only(sameType))).toBe('no-match')
  })

  it('counts only matching element types in forward order', () => {
    expect(match(position(0, 2, 'forward', sameType))).toBe('match')
    expect(match(position(0, 3, 'forward', sameType))).toBe('no-match')
  })

  it('counts only matching element types in reverse order', () => {
    expect(match(position(0, 2, 'reverse', sameType))).toBe('match')
    expect(match(position(0, 3, 'reverse', sameType))).toBe('no-match')
  })

  it('distinguishes elements with different namespaces', () => {
    const foreign: MarkupElement = {
      ...element('p'),
      namespace: 'http://www.w3.org/2000/svg',
    }
    const path = paths(foreign, target).at(-1) ?? []

    expect(match(position(0, 2), path)).toBe('match')
    expect(match(position(0, 1, 'forward', sameType), path)).toBe('match')
    expect(match(only(sameType), path)).toBe('match')
  })

  it('compares HTML element types case-insensitively', () => {
    const path = paths(element('P'), target).at(-1) ?? []

    expect(match(position(0, 2, 'forward', sameType), path)).toBe('match')
  })
})

describe('Structural filtered matching', () => {
  it('counts matching siblings in forward order', () => {
    expect(match(position(0, 2, 'forward', cards))).toBe('match')
    expect(match(position(0, 3, 'forward', cards))).toBe('no-match')
  })

  it('counts matching siblings in reverse order', () => {
    expect(match(position(0, 2, 'reverse', cards))).toBe('match')
    expect(match(position(0, 3, 'reverse', cards))).toBe('no-match')
  })

  it('requires the target itself to satisfy the filter', () => {
    expect(match(position(1, 0, 'forward', cards), [html, body, heading])).toBe('no-match')
  })

  it('counts selector-list alternatives without duplicate membership', () => {
    const selection = filtered(classPattern('card'), classPattern('heading'), classPattern('card'))

    expect(match(position(0, 3, 'forward', selection))).toBe('match')
    expect(match(position(0, 4, 'forward', selection))).toBe('no-match')
  })

  it('evaluates complex child selectors inside filters', () => {
    const selection = filtered([
      compound(null, { kind: 'type', name: 'body' }),
      compound('child', { kind: 'class', name: 'card' }),
    ])

    expect(match(position(0, 2, 'forward', selection))).toBe('match')
  })

  it('evaluates functional selectors inside filters', () => {
    const selection = filtered(
      pattern({ kind: 'class', name: 'card' }, negate({ kind: 'class', name: 'disabled' })),
    )

    expect(match(position(0, 1, 'reverse', selection))).toBe('match')
  })

  it('evaluates structural selectors inside filters', () => {
    const selection = filtered(pattern(position(2, 1)))

    expect(match(position(0, 2, 'forward', selection))).toBe('match')
  })

  it('evaluates structural selectors inside negation', () => {
    expect(match(negate(position(0, 1)))).toBe('match')
    expect(match(negate(position(0, 3)))).toBe('no-match')
  })

  it('combines structural and ordinary compound constraints', () => {
    expect(
      matchSelectorPattern(pattern({ kind: 'class', name: 'card' }, position(0, 3)), targetPath),
    ).toBe('match')

    expect(
      matchSelectorPattern(pattern({ kind: 'class', name: 'panel' }, position(0, 3)), targetPath),
    ).toBe('no-match')
  })

  it('combines structural and adjacent sibling constraints', () => {
    const selector = [compound(null, position(0, 2)), compound('adjacent-sibling', position(0, 3))]

    expect(matchSelectorPattern(selector, targetPath)).toBe('match')
  })

  it('evaluates structural constraints on ancestors', () => {
    const selector = [compound(null, only()), compound('child', { kind: 'class', name: 'card' })]

    expect(matchSelectorPattern(selector, targetPath)).toBe('match')
  })
})

describe('Structural matching uncertainty', () => {
  const template: MarkupElement = {
    ...element('p'),
    structure: 'template',
  }

  it('preserves conditional target membership', () => {
    const selection = filtered(pattern({ kind: 'hover' }))

    expect(match(position(1, 0, 'forward', selection))).toBe('conditional')
  })

  it('preserves conditional preceding sibling membership', () => {
    const selection = filtered(classPattern('card'), pattern({ kind: 'hover' }))

    expect(match(position(0, 2, 'forward', selection))).toBe('conditional')
  })

  it('ignores uncertain siblings outside the counting direction', () => {
    const forwardPath = paths(target, template)[0] ?? []
    const reversePath = paths(template, target).at(-1) ?? []

    expect(match(position(0, 1), forwardPath)).toBe('match')
    expect(match(position(0, 1, 'reverse'), reversePath)).toBe('match')
  })

  it('preserves uncertainty for preceding template structures', () => {
    const path = paths(template, target).at(-1) ?? []

    expect(match(position(0, 2), path)).toBe('unsupported')
    expect(match(negate(position(0, 2)), path)).toBe('unsupported')
  })

  it('preserves uncertainty for following template structures', () => {
    const path = paths(target, template)[0] ?? []

    expect(match(position(0, 2, 'reverse'), path)).toBe('unsupported')
    expect(match(only(), path)).toBe('unsupported')
  })

  it('rejects only-child when another established sibling exists', () => {
    const path = paths(template, first, target).at(-1) ?? []

    expect(match(only(), path)).toBe('no-match')
  })

  it('preserves uncertainty for incomplete class membership', () => {
    const uncertain: MarkupElement = {
      ...element('p'),
      classEvidence: {
        established: [],
        possible: ['card'],
        complete: false,
      },
    }
    const path = paths(uncertain, target).at(-1) ?? []

    expect(match(position(0, 2, 'forward', cards), path)).toBe('unsupported')
  })

  it('preserves uncertainty for foreign filtered siblings', () => {
    const foreign: MarkupElement = {
      ...element('p', { class: 'card' }),
      namespace: 'http://www.w3.org/2000/svg',
    }
    const path = paths(foreign, target).at(-1) ?? []

    expect(match(position(0, 2, 'forward', cards), path)).toBe('unsupported')
  })

  it('rejects detached targets', () => {
    expect(match(position(0, 1), [html, body, element('p')])).toBe('unsupported')
  })

  it('rejects detached ancestors', () => {
    expect(match(position(0, 1), [element('html'), body, target])).toBe('unsupported')
  })

  it('rejects duplicate sibling identities', () => {
    const path = paths(first, first, target).at(-1) ?? []

    expect(match(position(0, 3), path)).toBe('unsupported')
  })

  it('rejects empty filters', () => {
    expect(match(position(0, 1, 'forward', filtered()))).toBe('unsupported')
  })

  it('rejects malformed filter patterns', () => {
    expect(match(position(0, 1, 'forward', filtered([])))).toBe('unsupported')
  })

  it('rejects unsupported numeric constraints', () => {
    expect(match(position(NaN, 1))).toBe('unsupported')
    expect(match(position(1, Infinity))).toBe('unsupported')
  })

  it('bounds recursive structural filters', () => {
    let test = position(0, 1)

    for (let depth = 0; depth < 40; depth += 1) {
      test = position(0, 1, 'forward', filtered(pattern(test)))
    }

    expect(match(test, [html])).toBe('unsupported')
  })

  it('shares the evaluation budget across structural filters', () => {
    const alternatives = Array.from({ length: 32768 }, () => classPattern('missing'))

    expect(match(position(0, 1, 'forward', filtered(...alternatives)))).toBe('unsupported')
  })
})

describe('Refined structural positional reasoning', () => {
  const uncertain: MarkupElement = {
    ...element('p'),
    classEvidence: {
      established: [],
      possible: ['card'],
      complete: false,
    },
  }

  const forwardPath = paths(first, uncertain, target).at(-1) ?? []
  const reversePath = paths(target, uncertain, first)[0] ?? []

  it.each([
    [1, 0, 'match'],
    [0, 2, 'unsupported'],
    [0, 3, 'unsupported'],
    [0, 4, 'no-match'],
    [-1, 3, 'match'],
    [-1, 1, 'no-match'],
    [3, 1, 'no-match'],
    [1, 2, 'match'],
    [1, 3, 'unsupported'],
  ] as const)('refines uncertain forward membership with a=%s b=%s', (a, b, expected) => {
    expect(match(position(a, b, 'forward', cards), forwardPath)).toBe(expected)
  })

  it.each([
    [1, 0, 'match'],
    [0, 2, 'unsupported'],
    [0, 3, 'unsupported'],
    [0, 4, 'no-match'],
    [-1, 3, 'match'],
    [-1, 1, 'no-match'],
  ] as const)('refines uncertain reverse membership with a=%s b=%s', (a, b, expected) => {
    expect(match(position(a, b, 'reverse', cards), reversePath)).toBe(expected)
  })

  it.each([
    [1, 0, 'match'],
    [0, 2, 'conditional'],
    [0, 3, 'conditional'],
    [0, 4, 'no-match'],
    [-1, 3, 'match'],
  ] as const)('refines conditional sibling membership with a=%s b=%s', (a, b, expected) => {
    const selection = filtered(classPattern('card'), pattern({ kind: 'hover' }))
    const path = paths(first, heading, target).at(-1) ?? []

    expect(match(position(a, b, 'forward', selection), path)).toBe(expected)
  })

  it.each([
    [1, 0, 'conditional'],
    [0, 1, 'conditional'],
    [0, 3, 'no-match'],
    [0, 0, 'no-match'],
    [-1, 2, 'conditional'],
  ] as const)('refines conditional target membership with a=%s b=%s', (a, b, expected) => {
    const selection = filtered(pattern({ kind: 'hover' }))
    const path = paths(first, target).at(-1) ?? []

    expect(match(position(a, b, 'forward', selection), path)).toBe(expected)
  })

  it('does not establish uncertain target membership', () => {
    const path = paths(first, uncertain).at(-1) ?? []

    expect(match(position(1, 0, 'forward', cards), path)).toBe('unsupported')
  })

  it('excludes impossible positions despite uncertain target membership', () => {
    const path = paths(first, uncertain).at(-1) ?? []

    expect(match(position(0, 3, 'forward', cards), path)).toBe('no-match')
  })

  it('preserves unsupported evidence when it affects the result', () => {
    const selection = filtered(classPattern('card'), pattern({ kind: 'hover' }))
    const path = paths(first, heading, uncertain, target).at(-1) ?? []

    expect(match(position(0, 3, 'forward', selection), path)).toBe('unsupported')
  })

  it('resolves mixed uncertainty when every position matches', () => {
    const selection = filtered(classPattern('card'), pattern({ kind: 'hover' }))
    const path = paths(first, heading, uncertain, target).at(-1) ?? []

    expect(match(position(-1, 4, 'forward', selection), path)).toBe('match')
  })

  it('negates an established positional nonmatch', () => {
    expect(match(negate(position(0, 4, 'forward', cards)), forwardPath)).toBe('match')
  })

  it('negates an established positional match', () => {
    expect(match(negate(position(1, 0, 'forward', cards)), forwardPath)).toBe('no-match')
  })

  it('preserves unresolved positional membership under negation', () => {
    expect(match(negate(position(0, 2, 'forward', cards)), forwardPath)).toBe('unsupported')
  })

  it('preserves uncertainty for filtered only-child membership', () => {
    const path = paths(uncertain, target).at(-1) ?? []

    expect(match(only(cards), path)).toBe('unsupported')
  })

  it('excludes filtered only-child with another established member', () => {
    expect(match(only(cards), forwardPath)).toBe('no-match')
  })

  it('does not assume a template contributes at most one element', () => {
    const template: MarkupElement = {
      ...element('template'),
      structure: 'template',
    }
    const path = paths(first, template, target).at(-1) ?? []

    expect(match(position(0, 4, 'forward', cards), path)).toBe('unsupported')

    expect(match(position(-1, 3, 'forward', cards), path)).toBe('unsupported')
  })

  it('does not let irrelevant template structures affect the position', () => {
    const template: MarkupElement = {
      ...element('template'),
      structure: 'template',
    }
    const path = paths(first, target, template)[1] ?? []

    expect(match(position(0, 2, 'forward', cards), path)).toBe('match')
  })
})
