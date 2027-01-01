import { describe, expect, it } from 'vitest'
import { evaluateSelectorPositionRange, matchesSelectorPosition } from '../src/selector-position.js'

describe('Selector positional arithmetic', () => {
  it.each([
    [1, 2, 1, true],
    [2, 2, 1, false],
    [3, 2, 1, true],
    [1, 2, 0, false],
    [2, 2, 0, true],
    [4, 2, 0, true],
    [1, 1, 0, true],
    [10, 1, 0, true],
    [2, 0, 3, false],
    [3, 0, 3, true],
    [4, 0, 3, false],
    [1, 0, 0, false],
    [1, 0, -2, false],
    [1, -1, 3, true],
    [2, -1, 3, true],
    [3, -1, 3, true],
    [4, -1, 3, false],
    [1, -2, 5, true],
    [2, -2, 5, false],
    [3, -2, 5, true],
    [5, -2, 5, true],
    [7, -2, 5, false],
    [1, -1, 0, false],
    [1, -1, -3, false],
    [1, 3, -2, true],
    [2, 3, -2, false],
    [4, 3, -2, true],
    [1, 2, 5, false],
    [3, 2, 5, false],
    [5, 2, 5, true],
    [7, 2, 5, true],
  ] as const)('evaluates position %s with a=%s and b=%s', (position, a, b, expected) => {
    expect(matchesSelectorPosition(position, a, b)).toBe(expected)
  })

  it.each([
    [0, 1, 0],
    [-1, 1, 0],
    [1.5, 1, 0],
    [NaN, 1, 0],
    [Infinity, 1, 0],
    [Number.MAX_SAFE_INTEGER + 1, 1, 0],
    [1, 1.5, 0],
    [1, 1, 1.5],
    [1, NaN, 0],
    [1, 1, Infinity],
    [1, Number.MAX_SAFE_INTEGER + 1, 0],
    [1, 1, Number.MIN_SAFE_INTEGER - 1],
  ] as const)('rejects unsupported numeric evidence %s, %s, %s', (position, a, b) => {
    expect(matchesSelectorPosition(position, a, b)).toBeUndefined()
  })

  it('preserves exact arithmetic beyond safe intermediate integers', () => {
    const minimum = Number.MIN_SAFE_INTEGER

    expect(matchesSelectorPosition(2, 2, minimum)).toBe(false)
    expect(matchesSelectorPosition(3, 2, minimum)).toBe(true)
  })

  it('supports maximum safe coefficients', () => {
    const maximum = Number.MAX_SAFE_INTEGER

    expect(matchesSelectorPosition(maximum, maximum, 0)).toBe(true)
    expect(matchesSelectorPosition(1, maximum, 0)).toBe(false)
  })

  it('supports minimum safe coefficients', () => {
    const minimum = Number.MIN_SAFE_INTEGER
    const maximum = Number.MAX_SAFE_INTEGER

    expect(matchesSelectorPosition(maximum, minimum, maximum)).toBe(true)
    expect(matchesSelectorPosition(1, minimum, maximum)).toBe(false)
  })

  it('preserves exact divisibility with large intermediate differences', () => {
    const maximum = Number.MAX_SAFE_INTEGER

    expect(matchesSelectorPosition(maximum, maximum, -maximum)).toBe(true)
    expect(matchesSelectorPosition(maximum - 1, maximum, -maximum)).toBe(false)
  })
})

describe('Selector positional ranges', () => {
  it.each([
    [2, 3, 1, 0, 'all'],
    [2, 3, 0, 2, 'some'],
    [2, 3, 0, 3, 'some'],
    [2, 3, 0, 4, 'none'],
    [2, 3, -1, 3, 'all'],
    [2, 3, -1, 2, 'some'],
    [2, 3, -1, 1, 'none'],
    [1, 5, 2, 1, 'some'],
    [2, 2, 2, 1, 'none'],
    [3, 3, 2, 1, 'all'],
    [2, 3, 3, 1, 'none'],
    [2, 4, 3, 1, 'some'],
    [1, 5, -2, 5, 'some'],
    [2, 2, -2, 5, 'none'],
    [1, 3, 1, 4, 'none'],
    [1, 5, 1, 4, 'some'],
    [1, 5, 1, -4, 'all'],
    [1, 5, -1, 0, 'none'],
    [1, 5, 0, 0, 'none'],
    [1, 5, 0, -2, 'none'],
  ] as const)(
    'evaluates range %s through %s with a=%s and b=%s',
    (minimum, maximum, a, b, expected) => {
      expect(evaluateSelectorPositionRange(minimum, maximum, a, b)).toBe(expected)
    },
  )

  it.each([
    [0, 3, 1, 0],
    [3, 2, 1, 0],
    [1.5, 3, 1, 0],
    [1, 3.5, 1, 0],
    [NaN, 3, 1, 0],
    [1, Infinity, 1, 0],
    [1, Number.MAX_SAFE_INTEGER + 1, 1, 0],
    [1, 3, NaN, 0],
    [1, 3, 1, Infinity],
    [1, 3, Number.MAX_SAFE_INTEGER + 1, 0],
  ] as const)('rejects unsupported range evidence %s, %s, %s, %s', (minimum, maximum, a, b) => {
    expect(evaluateSelectorPositionRange(minimum, maximum, a, b)).toBeUndefined()
  })

  it('evaluates enormous ranges without enumerating positions', () => {
    const maximum = Number.MAX_SAFE_INTEGER

    expect(evaluateSelectorPositionRange(1, maximum, 1, 0)).toBe('all')

    expect(evaluateSelectorPositionRange(1, maximum, -1, maximum)).toBe('all')

    expect(evaluateSelectorPositionRange(1, maximum, 2, 1)).toBe('some')

    expect(evaluateSelectorPositionRange(1, maximum, 0, -1)).toBe('none')
  })

  it('preserves exact arithmetic with extreme offsets', () => {
    const maximum = Number.MAX_SAFE_INTEGER
    const minimum = Number.MIN_SAFE_INTEGER

    expect(evaluateSelectorPositionRange(1, maximum, 1, minimum)).toBe('all')

    expect(evaluateSelectorPositionRange(1, maximum, maximum, minimum)).toBe('some')

    expect(evaluateSelectorPositionRange(1, maximum - 1, maximum, minimum)).toBe('none')

    expect(evaluateSelectorPositionRange(1, maximum, minimum, maximum)).toBe('some')
  })

  it('agrees with individual positional evaluation across small ranges', () => {
    for (let minimum = 1; minimum <= 6; minimum += 1) {
      for (let maximum = minimum; maximum <= 8; maximum += 1) {
        for (let a = -4; a <= 4; a += 1) {
          for (let b = -6; b <= 10; b += 1) {
            const outcomes = Array.from({ length: maximum - minimum + 1 }, (_, index) =>
              matchesSelectorPosition(minimum + index, a, b),
            )

            const expected = outcomes.every(Boolean)
              ? 'all'
              : outcomes.some(Boolean)
                ? 'some'
                : 'none'

            expect(evaluateSelectorPositionRange(minimum, maximum, a, b)).toBe(expected)
          }
        }
      }
    }
  })
})
