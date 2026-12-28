import { describe, expect, it } from 'vitest'
import { classifyPrimitiveTruthiness } from '../src/index.js'

describe('classifyPrimitiveTruthiness', () => {
  it.each([
    true,
    1,
    -1,
    0.5,
    Infinity,
    -Infinity,
    'active',
    'false',
    '0',
    ' ',
    '\n',
    '🎨',
    1n,
    -1n,
  ])('classifies %s as truthy', (value) => {
    expect(classifyPrimitiveTruthiness(value)).toBe('truthy')
  })

  it.each([false, 0, -0, NaN, '', null, undefined, 0n])('classifies %s as falsy', (value) => {
    expect(classifyPrimitiveTruthiness(value)).toBe('falsy')
  })

  it.each([
    { name: 'object', value: {} },
    { name: 'array', value: [] },
    { name: 'symbol', value: Symbol('active') },
    { name: 'function', value: () => true },
    { name: 'boxed boolean', value: new Boolean(false) },
  ])('preserves uncertainty for $name', ({ value }) => {
    expect(classifyPrimitiveTruthiness(value)).toBe('unknown')
  })

  it('does not invoke object coercion methods', () => {
    const value = {
      [Symbol.toPrimitive]() {
        throw new Error('Unexpected coercion')
      },
    }

    expect(classifyPrimitiveTruthiness(value)).toBe('unknown')
  })
})
