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

describe('functional selector specificity', () => {
  describe(':is()', () => {
    it.each([
      [':is(em, #foo)', [1, 0, 0]],
      [':is(#app, .card.active, div:hover)', [1, 0, 0]],
      [':is(.foo, div span)', [0, 1, 0]],
      ['.foo :is(.bar, #baz)', [1, 1, 0]],
      [':is(*)', [0, 0, 0]],
      [':IS(.card, #app)', [1, 0, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe(':not()', () => {
    it.each([
      [':not(em, strong#foo)', [1, 0, 1]],
      ['#s12:not(FOO)', [1, 0, 1]],
      ['.card:not(.disabled)', [0, 2, 0]],
      [':not(.card, .card.active)', [0, 2, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe(':has()', () => {
    it.each([
      [':has(> .child)', [0, 1, 0]],
      [':has(> .child, + #app)', [1, 0, 0]],
      [':has(~ span)', [0, 0, 1]],
      ['article:has(> .card.active)', [0, 2, 1]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe(':where()', () => {
    it.each([
      [':where(#app)', [0, 0, 0]],
      [':where(#app#main, .card.active)', [0, 0, 0]],
      ['.qux:where(em, #foo#bar#baz)', [0, 1, 0]],
      ['div:where(.card):hover', [0, 1, 1]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('nested functional pseudo-classes', () => {
    it.each([
      [':is(:where(#app), .card)', [0, 1, 0]],
      ['a:not(:is(#app, .card))', [1, 0, 1]],
      [':where(:is(#app, .card))', [0, 0, 0]],
      [':is(.card, :has(> #app))', [1, 0, 0]],
      [':is(#app, .card):not(.disabled)', [1, 1, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector)).toEqual(expected)
    })
  })

  describe('unsupported syntax', () => {
    it.each([
      ':is',
      ':is(.card, :custom(.active))',
      ':where(:unknown())',
      String.raw`:\69 s(#app)`,
      '> .child',
    ])('does not assign specificity to %s', (selector) => {
      expect(analyzeSpecificity(selector)).toBeUndefined()
    })
  })
})
