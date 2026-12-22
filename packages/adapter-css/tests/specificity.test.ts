import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'

import { calculateSelectorSpecificity } from '../src/specificity.js'

function analyzeSpecificity(text: string) {
  const selector = parse(text, { context: 'selector' })

  if (selector.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  return calculateSelectorSpecificity(selector)
}

describe('calculateSelectorSpecificity', () => {
  describe('basic selectors', () => {
    it.each([
      ['*', [0, 0, 0]],
      ['div', [0, 0, 1]],
      ['.card', [0, 1, 0]],
      ['#app', [1, 0, 0]],
      ['[disabled]', [0, 1, 0]],
      ['[data-state="active"]', [0, 1, 0]],
      [':hover', [0, 1, 0]],
      ['::before', [0, 0, 1]],
      ['::after', [0, 0, 1]],
      ['div.card:hover', [0, 2, 1]],
      ['#app .card[data-state="active"]:hover::before', [1, 3, 1]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('namespace selectors', () => {
    it.each([
      ['svg|*', [0, 0, 0]],
      ['*|*', [0, 0, 0]],
      ['|*', [0, 0, 0]],
      ['svg|a', [0, 0, 1]],
      ['*|a', [0, 0, 1]],
      ['|button', [0, 0, 1]],
      ['[svg|href]', [0, 1, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('legacy pseudo-elements', () => {
    it.each([
      ':before',
      ':after',
      ':first-line',
      ':first-letter',
      ':BEFORE',
      String.raw`:\62 efore`,
    ])('recognizes %s as a pseudo-element', (selector) => {
      expect(analyzeSpecificity(selector)).toEqual([0, 0, 1])
    })
  })

  describe('combinators', () => {
    it.each(['div span', 'div > span', 'div + span', 'div ~ span'])(
      'does not count combinators in %s',
      (selector) => {
        expect(analyzeSpecificity(selector)).toEqual([0, 0, 2])
      },
    )
  })

  describe('repeated selectors', () => {
    it.each([
      ['.card.card', [0, 2, 0]],
      ['#app#app', [2, 0, 0]],
      ['[disabled][disabled]', [0, 2, 0]],
      ['div:hover:hover', [0, 2, 1]],
    ])('counts repeated occurrences in %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  it('calculates each selector in a selector list independently', () => {
    const list = parse('div, .card, #app', { context: 'selectorList' })

    if (list.type !== 'SelectorList') {
      throw new Error('Expected a CSS selector list')
    }

    expect(
      list.children
        .toArray()
        .filter((node) => node.type === 'Selector')
        .map((selector) => calculateSelectorSpecificity(selector)),
    ).toEqual([
      [0, 0, 1],
      [0, 1, 0],
      [1, 0, 0],
    ])
  })

  it('does not assign specificity to unknown functional syntax', () => {
    expect(analyzeSpecificity(':custom(.card)')).toBeUndefined()
  })

  it('does not assign specificity to unresolved nesting selectors', () => {
    expect(analyzeSpecificity('&:hover')).toBeUndefined()
  })
})
