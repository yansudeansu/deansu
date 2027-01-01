import type { MarkupElement, SelectorCompound, SelectorTest } from '@deansu/contracts'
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

function functional(
  name: 'is' | 'where' | 'not',
  ...selectors: (readonly SelectorCompound[])[]
): SelectorTest {
  return { kind: 'functional', name, selectors }
}

function classPattern(name: string): readonly SelectorCompound[] {
  return [compound(null, { kind: 'class', name })]
}

const heading = element('h2')
const card = element('article', { class: 'card' })
const disabled = element('article', { class: 'card disabled' })
const panel = element('section', { class: 'panel' })
const main = element('main', {}, [heading, card, disabled, panel])
const body = element('body', {}, [main])
const html = element('html', {}, [body])

const cardPath = [html, body, main, card]
const disabledPath = [html, body, main, disabled]
const panelPath = [html, body, main, panel]

const hover = [compound(null, { kind: 'hover' })]
const cardClass = classPattern('card')
const disabledClass = classPattern('disabled')
const panelClass = classPattern('panel')
const missingClass = classPattern('missing')

function match(test: SelectorTest, path = cardPath) {
  return matchSelectorPattern([compound(null, test)], path)
}

describe('Functional selector matching', () => {
  it.each(['is', 'where'] as const)('matches any established alternative in :%s()', (name) => {
    const test = functional(name, cardClass, panelClass)

    expect(match(test)).toBe('match')
    expect(match(test, panelPath)).toBe('match')
  })

  it.each(['is', 'where'] as const)('rejects unmatched alternatives in :%s()', (name) => {
    expect(match(functional(name, disabledClass, missingClass))).toBe('no-match')
  })

  it('matches negation when every argument is excluded', () => {
    expect(match(functional('not', disabledClass, missingClass))).toBe('match')
  })

  it('rejects negation when any argument matches', () => {
    expect(match(functional('not', missingClass, disabledClass), disabledPath)).toBe('no-match')
  })

  it('combines functional and ordinary compound constraints', () => {
    const pattern = [
      compound(null, { kind: 'class', name: 'card' }, functional('not', disabledClass)),
    ]

    expect(matchSelectorPattern(pattern, cardPath)).toBe('match')
    expect(matchSelectorPattern(pattern, disabledPath)).toBe('no-match')
    expect(matchSelectorPattern(pattern, panelPath)).toBe('no-match')
  })

  it('evaluates nested functional arguments', () => {
    const nested = [compound(null, functional('is', disabledClass, panelClass))]

    const test = functional('not', nested)

    expect(match(test)).toBe('match')
    expect(match(test, disabledPath)).toBe('no-match')
    expect(match(test, panelPath)).toBe('no-match')
  })

  it('preserves double negation', () => {
    const test = functional('not', [compound(null, functional('not', cardClass))])

    expect(match(test)).toBe('match')
    expect(match(test, panelPath)).toBe('no-match')
  })

  it('evaluates complex child arguments against the same subject', () => {
    const argument = [
      compound(null, { kind: 'type', name: 'main' }),
      compound('child', { kind: 'class', name: 'card' }),
    ]

    expect(match(functional('is', argument))).toBe('match')
    expect(match(functional('not', argument))).toBe('no-match')
    expect(match(functional('is', argument), panelPath)).toBe('no-match')
  })

  it('evaluates descendant arguments', () => {
    const argument = [
      compound(null, { kind: 'type', name: 'body' }),
      compound('descendant', { kind: 'class', name: 'card' }),
    ]

    expect(match(functional('where', argument))).toBe('match')
  })

  it('evaluates functional constraints on ancestors', () => {
    const pattern = [
      compound(null, functional('is', [compound(null, { kind: 'type', name: 'main' })])),
      compound('child', { kind: 'class', name: 'card' }),
    ]

    expect(matchSelectorPattern(pattern, cardPath)).toBe('match')
    expect(matchSelectorPattern(pattern, panelPath)).toBe('no-match')
  })

  it('evaluates adjacent sibling arguments', () => {
    const argument = [
      compound(null, { kind: 'type', name: 'h2' }),
      compound('adjacent-sibling', { kind: 'class', name: 'card' }),
    ]

    expect(match(functional('is', argument))).toBe('match')
    expect(match(functional('is', argument), disabledPath)).toBe('no-match')
  })

  it('evaluates subsequent sibling arguments', () => {
    const argument = [
      compound(null, { kind: 'type', name: 'h2' }),
      compound('subsequent-sibling', { kind: 'class', name: 'card' }),
    ]

    expect(match(functional('where', argument))).toBe('match')
    expect(match(functional('where', argument), disabledPath)).toBe('match')
  })

  it('preserves conditional alternatives', () => {
    expect(match(functional('is', missingClass, hover))).toBe('conditional')
    expect(match(functional('where', hover))).toBe('conditional')
    expect(match(functional('not', hover))).toBe('conditional')
  })

  it('accepts established alternatives despite conditional alternatives', () => {
    expect(match(functional('is', hover, cardClass))).toBe('match')
    expect(match(functional('not', hover, cardClass))).toBe('no-match')
  })

  it('preserves uncertainty for detached sibling relationships', () => {
    const argument = [
      compound(null, { kind: 'type', name: 'h2' }),
      compound('adjacent-sibling', { kind: 'class', name: 'card' }),
    ]

    const detachedPath = [html, body, main, element('article', { class: 'card' })]

    expect(match(functional('is', argument), detachedPath)).toBe('unsupported')
    expect(match(functional('not', argument), detachedPath)).toBe('unsupported')
    expect(match(functional('is', argument, cardClass), detachedPath)).toBe('match')
  })

  it('matches attribute constraints inside functional arguments', () => {
    const argument = [compound(null, { kind: 'attribute', name: 'class', operator: null })]

    expect(match(functional('is', argument))).toBe('match')
    expect(match(functional('not', argument))).toBe('no-match')
  })

  it('preserves uncertainty for dynamic attributes inside negation', () => {
    const location = {
      uri: 'file:///index.html',
      range: {
        start: { offset: 0, line: 0, column: 0 },
        end: { offset: 1, line: 0, column: 1 },
      },
    }

    const target: MarkupElement = {
      ...card,
      dynamicAttributes: [
        {
          kind: 'spread',
          expression: 'props',
          location,
          expressionLocation: location,
        },
      ],
    }

    const argument = [compound(null, { kind: 'attribute', name: 'disabled', operator: null })]

    expect(match(functional('not', argument), [html, body, main, target])).toBe('unsupported')
  })

  it.each(['is', 'where', 'not'] as const)('rejects empty argument lists in :%s()', (name) => {
    expect(match(functional(name))).toBe('unsupported')
  })

  it('does not turn malformed argument patterns into established matches', () => {
    expect(match(functional('not', []))).toBe('unsupported')
    expect(match(functional('not', [compound('child', { kind: 'universal' })]))).toBe('unsupported')
  })

  it('supports ordinary nested functional expressions', () => {
    let test: SelectorTest = functional('is', cardClass)

    for (let depth = 0; depth < 16; depth += 1) {
      test = functional('is', [compound(null, test)])
    }

    expect(match(test)).toBe('match')
  })

  it('bounds excessively nested functional expressions', () => {
    let test: SelectorTest = functional('is', cardClass)

    for (let depth = 0; depth < 64; depth += 1) {
      test = functional('not', [compound(null, test)])
    }

    expect(match(test)).toBe('unsupported')
  })

  it('safely evaluates combined functional and combinator recursion', () => {
    const path: MarkupElement[] = Array.from({ length: 256 }, (_, index) =>
      element(index === 0 ? 'html' : index === 1 ? 'body' : 'div'),
    )

    let test: SelectorTest = { kind: 'universal' }

    for (let depth = 0; depth < 32; depth += 1) {
      const argument = [
        compound(null, { kind: 'universal' }),
        ...Array.from({ length: 254 }, () => compound('child', { kind: 'universal' })),
        compound('child', test),
      ]

      test = functional('is', argument)
    }

    const result = matchSelectorPattern([compound(null, test)], path)

    expect(['match', 'unsupported']).toContain(result)
  })

  it('shares the evaluation budget across functional alternatives', () => {
    const alternatives = Array.from({ length: 32768 }, () => missingClass)

    expect(match(functional('not', ...alternatives))).toBe('unsupported')
  })
})
