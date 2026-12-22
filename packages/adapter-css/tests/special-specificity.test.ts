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

describe('special selector specificity', () => {
  describe('structural pseudo-classes', () => {
    it.each([
      [':nth-child(odd)', [0, 1, 0]],
      ['li:nth-child(odd)', [0, 1, 1]],
      [':nth-last-child(2n + 1)', [0, 1, 0]],
      [':nth-of-type(2n)', [0, 1, 0]],
      [':nth-last-of-type(3n + 1)', [0, 1, 0]],
      [':nth-child(even of li, .item)', [0, 2, 0]],
      [':nth-child(2n of .card, #app)', [1, 1, 0]],
      [':nth-last-child(odd of #app, .card)', [1, 1, 0]],
      [':nth-child(2n of :where(#app))', [0, 1, 0]],
      [':nth-child(odd of :is(#app, .card))', [1, 1, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('linguistic pseudo-classes', () => {
    it.each([
      [':lang(en)', [0, 1, 0]],
      ['div:lang(en)', [0, 1, 1]],
      [':dir(rtl)', [0, 1, 0]],
      ['.card:dir(ltr)', [0, 2, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('shadow DOM selectors', () => {
    it.each([
      [':host', [0, 1, 0]],
      [':host(.card)', [0, 2, 0]],
      [':host(#app)', [1, 1, 0]],
      [':host-context(#app)', [1, 1, 0]],
      [':host(:where(#app))', [0, 1, 0]],
      ['::slotted(*)', [0, 0, 1]],
      ['::slotted(.card)', [0, 1, 1]],
      ['slot::slotted(#app)', [1, 0, 2]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('unsupported special selector syntax', () => {
    it.each([
      ':nth-child',
      ':nth-child(odd of :custom(.card))',
      ':host-context',
      ':host(:custom(.card))',
      '::slotted',
      '::slotted(:custom(.card))',
      ':lang',
      ':dir',
    ])('does not assign specificity to %s', (selector) => {
      expect(analyzeSpecificity(selector)).toBeUndefined()
    })
  })
})
