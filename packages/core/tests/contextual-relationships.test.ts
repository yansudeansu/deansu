import type {
  MarkupElement,
  MarkupStructuralEvidence,
  SelectorCompound,
  SelectorTest,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchContextualSelectorPattern } from '../src/selector-match.js'

const established: MarkupStructuralEvidence = {
  presence: 'established',
  multiplicity: 'single',
  parent: 'established',
  children: 'established',
}

function element(
  tagName: string,
  children: readonly MarkupElement[] = [],
  structuralEvidence = established,
): MarkupElement {
  return {
    origin: 'implicit',
    structure: 'template',
    identity: 'native',
    namespace: 'http://www.w3.org/1999/xhtml',
    tagName,
    attributes: [],
    children,
    structuralEvidence,
  }
}

function relationship(
  name: string,
  combinator: SelectorCompound['combinator'],
): readonly SelectorCompound[] {
  return [
    { combinator: null, tests: [{ kind: 'type', name }] },
    { combinator, tests: [{ kind: 'type', name: 'span' }] },
  ]
}

describe('contextual relationship integration', () => {
  it.each(['child', 'descendant'] as const)(
    'establishes supported %s relationships',
    (combinator) => {
      const target = element('span')
      const parent = element('div', [target])

      expect(
        matchContextualSelectorPattern(relationship('div', combinator), [parent, target]),
      ).toBe('match')
    },
  )

  it('excludes a nonmatching established direct parent', () => {
    const target = element('span')
    const parent = element('div', [target])

    expect(matchContextualSelectorPattern(relationship('section', 'child'), [parent, target])).toBe(
      'no-match',
    )
  })

  it('preserves unknown external ancestors', () => {
    const target = element('span')
    const parent = element('div', [target])

    expect(
      matchContextualSelectorPattern(relationship('section', 'descendant'), [parent, target]),
    ).toBe('uncertain')
  })

  it('establishes a known ancestor without an external root', () => {
    const target = element('span')
    const parent = element('div', [target])
    const ancestor = element('section', [parent])

    expect(
      matchContextualSelectorPattern(relationship('section', 'descendant'), [
        ancestor,
        parent,
        target,
      ]),
    ).toBe('match')
  })

  it('preserves uncertain parent relationships', () => {
    const target = element('span', [], {
      ...established,
      parent: 'unknown',
    })
    const parent = element('div', [target])

    expect(matchContextualSelectorPattern(relationship('div', 'child'), [parent, target])).toBe(
      'uncertain',
    )
  })

  it.each(['adjacent-sibling', 'subsequent-sibling'] as const)(
    'establishes supported %s relationships',
    (combinator) => {
      const target = element('span')
      const parent = element('div', [element('strong'), target])

      expect(
        matchContextualSelectorPattern(relationship('strong', combinator), [parent, target]),
      ).toBe('match')
    },
  )

  it('preserves uncertainty for incomplete sibling sequences', () => {
    const target = element('span')
    const parent = element('div', [element('strong'), target], {
      ...established,
      children: 'unknown',
    })

    expect(
      matchContextualSelectorPattern(relationship('strong', 'adjacent-sibling'), [parent, target]),
    ).toBe('uncertain')
  })

  const secondChild: SelectorTest = {
    kind: 'structural',
    selection: { kind: 'all' },
    constraint: {
      kind: 'position',
      direction: 'forward',
      a: 0,
      b: 2,
    },
  }

  it('evaluates established template sibling positions', () => {
    const target = element('span')
    const parent = element('div', [element('strong'), target])

    expect(
      matchContextualSelectorPattern(
        [{ combinator: null, tests: [secondChild] }],
        [parent, target],
      ),
    ).toBe('match')
  })

  it('does not assume template roots are singleton siblings', () => {
    expect(
      matchContextualSelectorPattern(
        [{ combinator: null, tests: [secondChild] }],
        [element('span')],
      ),
    ).toBe('uncertain')
  })
})
