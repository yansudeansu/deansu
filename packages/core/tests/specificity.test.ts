import { describe, expect, it } from 'vitest'

import { addSpecificities, compareSpecificities, maxSpecificity } from '../src/index.js'

describe('addSpecificities', () => {
  it('adds corresponding specificity components', () => {
    expect(addSpecificities([1, 2, 3], [4, 5, 6])).toEqual([5, 7, 9])
  })

  it('preserves specificity when adding zero', () => {
    expect(addSpecificities([1, 2, 3], [0, 0, 0])).toEqual([1, 2, 3])
  })
})

describe('compareSpecificities', () => {
  it('prioritizes ID selectors over class and type selectors', () => {
    expect(compareSpecificities([1, 0, 0], [0, 100, 100])).toBeGreaterThan(0)
    expect(compareSpecificities([0, 100, 100], [1, 0, 0])).toBeLessThan(0)
  })

  it('prioritizes class selectors over type selectors', () => {
    expect(compareSpecificities([0, 1, 0], [0, 0, 100])).toBeGreaterThan(0)
    expect(compareSpecificities([0, 0, 100], [0, 1, 0])).toBeLessThan(0)
  })

  it('compares type selectors when other components are equal', () => {
    expect(compareSpecificities([1, 2, 3], [1, 2, 2])).toBeGreaterThan(0)
    expect(compareSpecificities([1, 2, 2], [1, 2, 3])).toBeLessThan(0)
  })

  it('recognizes equal specificities', () => {
    expect(compareSpecificities([1, 2, 3], [1, 2, 3])).toBe(0)
  })
})

describe('maxSpecificity', () => {
  it('returns undefined for an empty collection', () => {
    expect(maxSpecificity([])).toBeUndefined()
  })

  it('returns the specificity from a single-element collection', () => {
    expect(maxSpecificity([[0, 1, 0]])).toEqual([0, 1, 0])
  })

  it('returns the highest specificity lexicographically', () => {
    expect(
      maxSpecificity([
        [0, 100, 0],
        [1, 0, 0],
        [0, 0, 100],
      ]),
    ).toEqual([1, 0, 0])
  })

  it('handles equal specificities', () => {
    expect(
      maxSpecificity([
        [0, 1, 0],
        [0, 1, 0],
      ]),
    ).toEqual([0, 1, 0])
  })
})
