import type { SelectorSpecificity } from '@deansu/contracts'
import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'

import { calculateSelectorSpecificity } from '../src/specificity.js'

function analyzeSpecificity(
  text: string,
  parentSpecificities?: readonly (SelectorSpecificity | undefined)[] | null,
) {
  const selector = parse(text, { context: 'selector' })

  if (selector.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  return calculateSelectorSpecificity(selector, parentSpecificities)
}

describe('nesting selector specificity', () => {
  const parentSpecificities: readonly SelectorSpecificity[] = [
    [1, 0, 0],
    [0, 2, 1],
  ]

  describe('explicit nesting selectors', () => {
    it.each([
      ['&', [1, 0, 0]],
      ['&:hover', [1, 1, 0]],
      ['& .title', [1, 1, 0]],
      ['.wrapper &', [1, 1, 0]],
      ['& .icon &', [2, 1, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector, parentSpecificities)).toEqual(expected)
    })
  })

  describe('implicit nesting selectors', () => {
    it.each([
      ['.icon', [1, 1, 0]],
      ['> .button', [1, 1, 0]],
      ['+ .sibling', [1, 1, 0]],
      ['span', [1, 0, 1]],
      [':where(.card)', [1, 0, 0]],
      ['> :is(&, .card)', [2, 0, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector, parentSpecificities)).toEqual(expected)
    })
  })

  describe('nesting within functional selectors', () => {
    it.each([
      [':is(&, .card)', [1, 0, 0]],
      [':not(&)', [1, 0, 0]],
      [':where(&) .card', [0, 1, 0]],
      [':has(> &)', [1, 0, 0]],
      [':nth-child(odd of &, .card)', [1, 1, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector, parentSpecificities)).toEqual(expected)
    })
  })

  describe('selectors without an enclosing style rule', () => {
    it.each([
      ['&', [0, 0, 0]],
      ['&:hover', [0, 1, 0]],
      [':is(&, .card)', [0, 1, 0]],
    ])('calculates specificity for %s', (selector, expected) => {
      expect(analyzeSpecificity(selector, null)).toEqual(expected)
    })
  })

  describe('unavailable nesting specificity', () => {
    it('does not resolve nesting without context', () => {
      expect(analyzeSpecificity('&')).toBeUndefined()
    })

    it('does not guess the maximum of incomplete parent specificities', () => {
      expect(analyzeSpecificity('& .card', [[0, 1, 0], undefined])).toBeUndefined()
    })

    it('does not guess implicit nesting specificity', () => {
      expect(analyzeSpecificity('.card', [undefined])).toBeUndefined()
    })

    it('does not treat an empty parent selector collection as zero', () => {
      expect(analyzeSpecificity('&', [])).toBeUndefined()
    })
  })
})
