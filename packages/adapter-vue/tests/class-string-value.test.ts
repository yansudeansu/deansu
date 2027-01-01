import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { resolveClassStringValue } from '../src/class-string-value.js'

function resolve(source: string): string | undefined {
  return resolveClassStringValue(
    parseExpression(source, {
      plugins: ['typescript'],
      createParenthesizedExpressions: true,
    }),
  )
}

describe('resolveClassStringValue', () => {
  it.each([
    { source: "''", expected: '' },
    { source: "'card'", expected: 'card' },
    { source: "' card '", expected: ' card ' },
    { source: "'\\u00a0card\\u00a0'", expected: '\u00a0card\u00a0' },
    { source: "'card\\tactive'", expected: 'card\tactive' },
    { source: '`card active`', expected: 'card active' },
    { source: "`card ${'active'}`", expected: 'card active' },
    { source: "`card${''}`", expected: 'card' },
    { source: "'card-' + 'active'", expected: 'card-active' },
    { source: "'card' + (' ' + 'active')", expected: 'card active' },
    { source: "`card ${'active' + '-large'}`", expected: 'card active-large' },
    { source: "('card')", expected: 'card' },
    { source: "'card' as string", expected: 'card' },
    { source: "'card' satisfies string", expected: 'card' },
    { source: "'card'!", expected: 'card' },
    { source: "<string>'card'", expected: 'card' },
  ])('resolves $source without normalizing it', ({ source, expected }) => {
    expect(resolve(source)).toBe(expected)
  })

  it.each([
    'value',
    'null',
    'true',
    '42',
    'undefined',
    "['card']",
    '{ card: true }',
    "'card-' + value",
    '`card-${value}`',
    '`card-${42}`',
    "'card-' + 42",
    '1 + 2',
    "'card' - 'active'",
    "visible ? 'card' : 'active'",
    "value || 'card'",
    "String('card')",
    'tag`card`',
  ])('leaves unsupported expressions unresolved: %s', (source) => {
    expect(resolve(source)).toBeUndefined()
  })

  it('bounds expression depth', () => {
    const source = '('.repeat(70) + "'card'" + ')'.repeat(70)

    expect(resolve(source)).toBeUndefined()
  })

  it('bounds resolved string length', () => {
    expect(resolve(JSON.stringify('a'.repeat(65536)))).toHaveLength(65536)
    expect(resolve(JSON.stringify('a'.repeat(65537)))).toBeUndefined()
  })

  it('bounds concatenated string length', () => {
    const value = JSON.stringify('a'.repeat(32769))

    expect(resolve(`${value} + ${value}`)).toBeUndefined()
  })

  it('bounds template string length', () => {
    const source = '`' + 'a'.repeat(65537) + '`'

    expect(resolve(source)).toBeUndefined()
  })

  it('bounds total expression visits', () => {
    function balanced(depth: number): string {
      if (depth === 0) {
        return "'a'"
      }

      const child = balanced(depth - 1)

      return `(${child} + ${child})`
    }

    expect(resolve(balanced(10))).toBeUndefined()
  })
})
