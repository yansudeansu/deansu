import { describe, expect, it } from 'vitest'
import {
  normalizeReactStyleProperty,
  normalizeReactStyleValue,
} from '../src/inline-style-normalization.js'

describe('React inline style property normalization', () => {
  it.each([
    ['color', 'color'],
    ['marginTop', 'margin-top'],
    ['backgroundColor', 'background-color'],
    ['WebkitTransform', '-webkit-transform'],
    ['MozAppearance', '-moz-appearance'],
    ['OTransition', '-o-transition'],
    ['msTransition', '-ms-transition'],
    ['cssFloat', 'float'],
    ['--Size', '--Size'],
    ['--accent-color', '--accent-color'],
  ])('normalizes %s to %s', (property, expected) => {
    expect(normalizeReactStyleProperty(property)).toBe(expected)
  })

  it.each(['', 'margin-top', 'Color', 'color;opacity', 'color: red', '--', '1'])(
    'does not normalize unsupported property %s',
    (property) => {
      expect(normalizeReactStyleProperty(property)).toBeUndefined()
    },
  )
})

describe('React inline style value normalization', () => {
  it.each([
    ['marginTop', 8, '8px'],
    ['marginTop', -8, '-8px'],
    ['marginTop', 0, '0'],
    ['width', 2.5, '2.5px'],
    ['opacity', 0.5, '0.5'],
    ['zIndex', 10, '10'],
    ['lineHeight', 1.5, '1.5'],
    ['flexGrow', 2, '2'],
    ['--Size', 8, '8'],
    ['color', ' red ', 'red'],
    ['transform', 'scale(1)', 'scale(1)'],
    ['width', 'calc(100% - 8px)', 'calc(100% - 8px)'],
    ['color', 'var(--accent)', 'var(--accent)'],
  ] as const)('normalizes %s value %s', (property, value, expected) => {
    expect(normalizeReactStyleValue(property, value)).toEqual({
      kind: 'value',
      value: expected,
    })
  })

  it.each([null, true, false, '', '   '])(
    'preserves empty assignment semantics for %s',
    (value) => {
      expect(normalizeReactStyleValue('color', value)).toEqual({
        kind: 'empty',
      })
    },
  )

  it.each([
    ['color', 'red !important'],
    ['color', 'red; opacity: 0'],
    ['color', '{red}'],
    ['unknownProperty', 8],
    ['color', Number.NaN],
    ['width', Number.POSITIVE_INFINITY],
    ['width', Number.NEGATIVE_INFINITY],
  ] as const)('preserves unsupported %s value %s', (property, value) => {
    expect(normalizeReactStyleValue(property, value)).toEqual({
      kind: 'unsupported',
    })
  })
})
