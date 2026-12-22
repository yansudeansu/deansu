import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'

import { extractSelectorSubject } from '../src/selector-subject.js'

function parseSelector(content: string) {
  const selector = parse(content, { context: 'selector' })

  if (selector.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  return selector
}

describe('extractSelectorSubject', () => {
  it.each([
    ['button.primary', { typeName: 'button', pseudoElement: null }],
    ['input#name.active', { typeName: 'input', id: 'name', pseudoElement: null }],
    ['#first', { id: 'first', pseudoElement: null }],
    ['.button', { pseudoElement: null }],
    ['*', { pseudoElement: null }],
    ['[disabled]', { pseudoElement: null }],
    [':hover', { pseudoElement: null }],
  ])('extracts explicit subject constraints for %s', (selector, expected) => {
    expect(extractSelectorSubject(parseSelector(selector))).toEqual(expected)
  })

  it.each([
    'div button.primary',
    'div > button.primary',
    'div + button.primary',
    'div ~ button.primary',
    '#ancestor .container > button.primary',
  ])('ignores ancestor and sibling constraints in %s', (selector) => {
    expect(extractSelectorSubject(parseSelector(selector))).toEqual({
      typeName: 'button',
      pseudoElement: null,
    })
  })

  it('decodes escaped type names and IDs', () => {
    expect(extractSelectorSubject(parseSelector(String.raw`b\75 tton#\66 irst`))).toEqual({
      typeName: 'button',
      id: 'first',
      pseudoElement: null,
    })
  })

  it('preserves authored case in type names and IDs', () => {
    expect(extractSelectorSubject(parseSelector('BUTTON#Submit'))).toEqual({
      typeName: 'BUTTON',
      id: 'Submit',
      pseudoElement: null,
    })
  })

  it('preserves a repeated identical ID constraint', () => {
    expect(extractSelectorSubject(parseSelector('#first#first'))).toEqual({
      id: 'first',
      pseudoElement: null,
    })
  })

  it('does not select an arbitrary ID from multiple distinct constraints', () => {
    expect(extractSelectorSubject(parseSelector('#first#second'))).toEqual({
      pseudoElement: null,
    })
  })

  it.each(['svg|a', '*|a', '|a', 'svg|*', '*|*'])(
    'does not infer an unqualified type name from %s',
    (selector) => {
      expect(extractSelectorSubject(parseSelector(selector))).toEqual({
        pseudoElement: null,
      })
    },
  )

  it.each([
    ['button::before', 'before'],
    ['button::after', 'after'],
    ['button:BEFORE', 'before'],
    ['button:first-line', 'first-line'],
    ['button::marker', 'marker'],
    [String.raw`button::\62 efore`, 'before'],
  ])('recognizes the pseudo-element target in %s', (selector, pseudoElement) => {
    expect(extractSelectorSubject(parseSelector(selector))).toEqual({
      typeName: 'button',
      pseudoElement,
    })
  })

  it.each([':is(button, input)', ':where(.card, #app)', ':not(#hidden)', '.card:has(> .child)'])(
    'does not treat functional pseudo-class arguments as direct constraints: %s',
    (selector) => {
      expect(extractSelectorSubject(parseSelector(selector))).toEqual({
        pseudoElement: null,
      })
    },
  )

  it('retains explicit constraints surrounding functional pseudo-classes', () => {
    expect(extractSelectorSubject(parseSelector('button:is(.primary, #app)'))).toEqual({
      typeName: 'button',
      pseudoElement: null,
    })
  })

  it('does not fabricate an enclosing subject for nesting selectors', () => {
    expect(extractSelectorSubject(parseSelector('&:hover'))).toEqual({})
  })

  it('extracts the rightmost compound of a nested selector', () => {
    expect(extractSelectorSubject(parseSelector('& > button'))).toEqual({
      typeName: 'button',
      pseudoElement: null,
    })
  })

  it('retains an explicit pseudo-element target on a nesting selector', () => {
    expect(extractSelectorSubject(parseSelector('&::before'))).toEqual({
      pseudoElement: 'before',
    })
  })

  it.each([
    'a /deep/ b',
    'a >>> b',
    '.button::part(icon)',
    '::slotted(.card)',
    ':custom(.unknown)',
    'button::before::marker',
    'button::before > .icon',
  ])('does not infer subject constraints from unsupported syntax: %s', (selector) => {
    expect(extractSelectorSubject(parseSelector(selector))).toBeUndefined()
  })

  it('does not infer subject constraints from unexpected AST nodes', () => {
    const selector = parseSelector('button')

    selector.children.appendData({
      type: 'Raw',
      value: '???',
    })

    expect(extractSelectorSubject(selector)).toBeUndefined()
  })
})
