import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'

import { cssAdapter } from '../src/index.js'
import { normalizeSelectors } from '../src/selector.js'
import { createCssSourceReader } from '../src/source.js'
import { calculateSelectorSpecificity } from '../src/specificity.js'

function parseSelector(content: string) {
  const selector = parse(content, { context: 'selector' })

  if (selector.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  return selector
}

describe('Specificity edge cases', () => {
  it.each([
    ':nth-of-type(2n of .card)',
    ':nth-last-of-type(2n of .card)',
    'a /deep/ b',
    'a >>> b',
    'a > + b',
    '::part(button)',
  ])('does not assign specificity to unsupported syntax: %s', (content) => {
    expect(calculateSelectorSpecificity(parseSelector(content))).toBeUndefined()
  })

  it('does not assign specificity to a trailing combinator', () => {
    const selector = parseSelector('.card')

    selector.children.appendData({
      type: 'Combinator',
      name: '>',
    })

    expect(calculateSelectorSpecificity(selector)).toBeUndefined()
  })

  it('does not assign specificity to an unexpected selector node', () => {
    const selector = parseSelector('.card')

    selector.children.appendData({
      type: 'Raw',
      value: '?',
    })

    expect(calculateSelectorSpecificity(selector)).toBeUndefined()
  })

  it('does not assign specificity to an unexpected selector list member', () => {
    const selector = parseSelector(':is(.card)')
    const pseudoClass = selector.children.toArray()[0]

    if (pseudoClass?.type !== 'PseudoClassSelector') {
      throw new Error('Expected a pseudo-class')
    }

    const argument = pseudoClass.children?.toArray()[0]

    if (argument?.type !== 'SelectorList') {
      throw new Error('Expected a selector list')
    }

    argument.children.appendData({
      type: 'Raw',
      value: '?',
    })

    expect(calculateSelectorSpecificity(selector)).toBeUndefined()
  })

  it('preserves source information for an unexpected top-level selector list member', () => {
    const document = {
      uri: 'file:///styles.css',
      languageId: 'css',
      content: '.card',
    }

    const prelude = parse(document.content, {
      context: 'selectorList',
      positions: true,
    })

    if (prelude.type !== 'SelectorList') {
      throw new Error('Expected a selector list')
    }

    const original = prelude.children.toArray()[0]

    if (!original?.loc) {
      throw new Error('Expected a selector with a source location')
    }

    prelude.children.clear()
    prelude.children.appendData({
      type: 'Raw',
      value: document.content,
      loc: original.loc,
    })

    expect(normalizeSelectors(prelude, createCssSourceReader(document))).toEqual([
      {
        text: '.card',
        location: {
          uri: document.uri,
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 5, offset: 5 },
          },
        },
        provenance: { kind: 'authored' },
      },
    ])
  })
})

describe('Scoped declaration specificity', () => {
  it('reports unsupported scoped declarations without assigning them to the enclosing rule', async () => {
    const content = '#app { @scope (.card) { color: red; & .title { color: blue; } } }'

    const result = await cssAdapter.analyze({
      uri: 'file:///styles.css',
      languageId: 'css',
      content,
    })

    expect(result.status).toBe('partial')

    expect(result.diagnostics).toEqual([
      {
        code: 'css-unsupported-scoped-declaration',
        severity: 'warning',
        message: 'Unable to normalize a declaration directly within a CSS scope',
        source: 'css',
        location: {
          uri: 'file:///styles.css',
          range: {
            start: { line: 0, column: 24, offset: 24 },
            end: { line: 0, column: 34, offset: 34 },
          },
        },
      },
    ])

    expect(
      result.rules.map((rule) => ({
        selectors: rule.selectors.map(({ text, specificity }) => ({
          text,
          specificity,
        })),
        declarations: rule.declarations.map(({ property, value }) => ({
          property,
          value,
        })),
      })),
    ).toEqual([
      {
        selectors: [{ text: '#app', specificity: [1, 0, 0] }],
        declarations: [],
      },
      {
        selectors: [{ text: '& .title', specificity: [0, 1, 0] }],
        declarations: [{ property: 'color', value: 'blue' }],
      },
    ])
  })
})
