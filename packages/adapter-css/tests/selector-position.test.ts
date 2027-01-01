import { describe, expect, it } from 'vitest'
import { normalizePositionFormula } from '../src/selector-position.js'

describe('Positional selector formulas', () => {
  it.each([
    ['odd', 2, 1],
    ['even', 2, 0],
    ['ODD', 2, 1],
    ['Even', 2, 0],
  ] as const)('normalizes keyword %s', (name, a, b) => {
    expect(normalizePositionFormula({ type: 'Identifier', name })).toEqual({ a, b })
  })

  it('rejects unknown keywords', () => {
    expect(
      normalizePositionFormula({
        type: 'Identifier',
        name: 'unknown',
      }),
    ).toBeUndefined()
  })

  it.each([
    [null, '3', 0, 3],
    [null, '0', 0, 0],
    [null, '-2', 0, -2],
    ['1', null, 1, 0],
    ['-1', '3', -1, 3],
    ['2', '1', 2, 1],
    ['3', '-2', 3, -2],
    ['0', '2', 0, 2],
    ['+1', '+2', 1, 2],
    ['-0', '-0', 0, 0],
    ['9007199254740991', null, Number.MAX_SAFE_INTEGER, 0],
    [null, '-9007199254740991', 0, Number.MIN_SAFE_INTEGER],
  ] as const)('normalizes coefficients %s and %s', (rawA, rawB, a, b) => {
    expect(
      normalizePositionFormula({
        type: 'AnPlusB',
        a: rawA,
        b: rawB,
      }),
    ).toEqual({ a, b })
  })

  it.each([
    ['9007199254740993', null],
    [null, '9007199254740993'],
    ['-9007199254740993', null],
    [null, '-9007199254740993'],
    ['2.5', null],
    [null, '1.5'],
    ['1e3', null],
    [null, ''],
    ['Infinity', null],
    ['NaN', null],
    [' 2', null],
    ['0x10', null],
  ] as const)('rejects unsupported coefficients %s and %s', (a, b) => {
    expect(
      normalizePositionFormula({
        type: 'AnPlusB',
        a,
        b,
      }),
    ).toBeUndefined()
  })
})
