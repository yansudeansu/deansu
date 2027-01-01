import { describe, expect, it } from 'vitest'
import { convertInterceptedClassValue } from '../src/intercepted-class-value.js'

describe('convertInterceptedClassValue', () => {
  describe('without compiled static classes', () => {
    it.each([
      ['active', 'active'],
      ['card active', 'card active'],
      ['', ''],
      ['   ', '   '],
      [null, ''],
      [undefined, ''],
      [false, undefined],
      [true, undefined],
      [0, undefined],
      [42, undefined],
      [-1, undefined],
      [NaN, undefined],
      [Infinity, undefined],
      [0n, undefined],
      [42n, undefined],
    ] as const)('converts %s', (value, expected) => {
      expect(convertInterceptedClassValue(value, null)).toBe(expected)
    })
  })

  describe('with a nonempty static prefix', () => {
    it.each([
      ['active', 'card active'],
      ['card', 'card card'],
      ['', 'card'],
      ['   ', 'card    '],
      [null, 'card'],
      [undefined, 'card'],
      [false, 'card'],
      [true, 'card true'],
      [0, 'card'],
      [-0, 'card'],
      [42, 'card 42'],
      [-1, 'card -1'],
      [NaN, 'card'],
      [Infinity, 'card Infinity'],
      [0n, 'card'],
      [42n, 'card 42'],
    ] as const)('converts %s', (value, expected) => {
      expect(convertInterceptedClassValue(value, 'card')).toBe(expected)
    })
  })

  describe('with an empty static prefix', () => {
    it.each([
      ['active', 'active'],
      ['', ''],
      ['   ', '   '],
      [null, ''],
      [undefined, ''],
      [false, ''],
      [true, undefined],
      [0, ''],
      [42, undefined],
      [NaN, ''],
      [0n, ''],
      [42n, undefined],
    ] as const)('converts %s', (value, expected) => {
      expect(convertInterceptedClassValue(value, '')).toBe(expected)
    })
  })

  it('preserves the supplied prefix without normalizing whitespace', () => {
    expect(convertInterceptedClassValue('active', 'card surface')).toBe('card surface active')
  })
})
