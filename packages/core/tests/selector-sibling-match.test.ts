import type { MarkupElement, SelectorCompound, SelectorTest } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchSelectorPattern } from '../src/selector-match.js'

function element(tagName: string, children: readonly MarkupElement[] = []): MarkupElement {
  return {
    origin: 'implicit',
    tagName,
    namespace: 'http://www.w3.org/1999/xhtml',
    attributes: [],
    children,
  }
}

function compound(
  combinator: SelectorCompound['combinator'],
  ...tests: SelectorTest[]
): SelectorCompound {
  return { combinator, tests }
}

const first = element('p')
const heading = element('h2')
const adjacent = element('p')
const subsequent = element('p')
const nested = element('span')
const section = element('section', [nested])
const body = element('body', [first, heading, adjacent, subsequent, section])
const html = element('html', [body])

const headingTest = compound(null, { kind: 'type', name: 'h2' })
const adjacentTest = compound('adjacent-sibling', { kind: 'type', name: 'p' })
const subsequentTest = compound('subsequent-sibling', { kind: 'type', name: 'p' })

describe('sibling selector matching', () => {
  it('matches the immediately following sibling', () => {
    expect(matchSelectorPattern([headingTest, adjacentTest], [html, body, adjacent])).toBe('match')
  })

  it('does not skip intervening elements for adjacent siblings', () => {
    expect(matchSelectorPattern([headingTest, adjacentTest], [html, body, subsequent])).toBe(
      'no-match',
    )
  })

  it('matches all subsequent siblings satisfying the subject constraints', () => {
    for (const target of [adjacent, subsequent]) {
      expect(matchSelectorPattern([headingTest, subsequentTest], [html, body, target])).toBe(
        'match',
      )
    }
  })

  it('does not match elements preceding the left-hand selector', () => {
    for (const test of [adjacentTest, subsequentTest]) {
      expect(matchSelectorPattern([headingTest, test], [html, body, first])).toBe('no-match')
    }
  })

  it('does not match a sibling with an incompatible subject', () => {
    expect(matchSelectorPattern([headingTest, subsequentTest], [html, body, section])).toBe(
      'no-match',
    )
  })

  it('combines multiple adjacent sibling relationships', () => {
    expect(
      matchSelectorPattern([headingTest, adjacentTest, adjacentTest], [html, body, subsequent]),
    ).toBe('match')

    expect(
      matchSelectorPattern([headingTest, adjacentTest, adjacentTest], [html, body, adjacent]),
    ).toBe('no-match')
  })

  it('combines child and sibling relationships', () => {
    const selector = [
      compound(null, { kind: 'type', name: 'body' }),
      compound('child', { kind: 'type', name: 'h2' }),
      adjacentTest,
    ]

    expect(matchSelectorPattern(selector, [html, body, adjacent])).toBe('match')
  })

  it('combines sibling and descendant relationships', () => {
    const selector = [
      headingTest,
      compound('subsequent-sibling', { kind: 'type', name: 'section' }),
      compound('descendant', { kind: 'type', name: 'span' }),
    ]

    expect(matchSelectorPattern(selector, [html, body, section, nested])).toBe('match')
  })

  it('does not cross parent boundaries when matching siblings', () => {
    const selector = [headingTest, compound('subsequent-sibling', { kind: 'type', name: 'span' })]

    expect(matchSelectorPattern(selector, [html, body, section, nested])).toBe('no-match')
  })

  it('preserves conditional hover constraints on preceding siblings', () => {
    const selector = [compound(null, { kind: 'type', name: 'h2' }, { kind: 'hover' }), adjacentTest]

    expect(matchSelectorPattern(selector, [html, body, adjacent])).toBe('conditional')

    expect(matchSelectorPattern(selector, [html, body, subsequent])).toBe('no-match')
  })

  it('preserves uncertainty when the target is missing from its parent', () => {
    const detached = element('p')

    expect(matchSelectorPattern([headingTest, adjacentTest], [html, body, detached])).toBe(
      'unsupported',
    )
  })

  it('preserves uncertainty when an ancestor relationship is missing', () => {
    const detachedRoot = element('html')

    expect(
      matchSelectorPattern([headingTest, subsequentTest], [detachedRoot, body, subsequent]),
    ).toBe('unsupported')
  })

  it('rejects ambiguous target occurrences', () => {
    const target = element('p')
    const parent = element('body', [target, heading, target])
    const root = element('html', [parent])

    expect(matchSelectorPattern([headingTest, adjacentTest], [root, parent, target])).toBe(
      'unsupported',
    )
  })

  it('rejects ambiguous preceding sibling occurrences', () => {
    const target = element('p')
    const parent = element('body', [heading, heading, target])
    const root = element('html', [parent])

    expect(matchSelectorPattern([headingTest, subsequentTest], [root, parent, target])).toBe(
      'unsupported',
    )
  })

  it('rejects ambiguous ancestor occurrences', () => {
    const root = element('html', [body, body])

    expect(matchSelectorPattern([headingTest, adjacentTest], [root, body, adjacent])).toBe(
      'unsupported',
    )
  })

  it('rejects repeated identities in an ancestor path', () => {
    expect(
      matchSelectorPattern(
        [compound(null, { kind: 'type', name: 'p' })],
        [html, body, body, adjacent],
      ),
    ).toBe('unsupported')
  })

  it('does not assume HTML matching semantics for foreign siblings', () => {
    const foreign: MarkupElement = {
      ...element('h2'),
      namespace: 'http://www.w3.org/2000/svg',
    }
    const target = element('p')
    const parent = element('body', [foreign, target])
    const root = element('html', [parent])

    expect(matchSelectorPattern([headingTest, adjacentTest], [root, parent, target])).toBe(
      'unsupported',
    )
  })

  it('accepts an established subsequent match despite another unsupported candidate', () => {
    const foreign: MarkupElement = {
      ...element('h2'),
      namespace: 'http://www.w3.org/2000/svg',
    }
    const target = element('p')
    const parent = element('body', [foreign, heading, target])
    const root = element('html', [parent])

    expect(matchSelectorPattern([headingTest, subsequentTest], [root, parent, target])).toBe(
      'match',
    )
  })

  it('does not infer rendered sibling relationships from template structures', () => {
    const templateHeading: MarkupElement = {
      ...heading,
      structure: 'template',
    }
    const target = element('p')
    const parent = element('body', [templateHeading, target])
    const root = element('html', [parent])

    expect(matchSelectorPattern([headingTest, adjacentTest], [root, parent, target])).toBe(
      'unsupported',
    )
  })
})
