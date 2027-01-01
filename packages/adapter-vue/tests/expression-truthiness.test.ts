import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { evaluateExpressionTruthiness } from '../src/expression-truthiness.js'

function evaluate(source: string) {
  return evaluateExpressionTruthiness(
    parseExpression(source, {
      plugins: ['typescript'],
      createParenthesizedExpressions: true,
    }),
  )
}

describe('evaluateExpressionTruthiness', () => {
  it.each([
    'true',
    '1',
    '-1',
    '+1',
    '42n',
    '0x10n',
    "'card'",
    "' '",
    "'\\u00a0'",
    '`card`',
    "'card' + ''",
    "`card${''}`",
    '[]',
    '{}',
    '[value]',
    '{ card: value }',
    '() => false',
    'function () {}',
    '/card/',
    '!false',
    '!0',
    '!!1',
    "('card')",
    "'card' as string",
    'true satisfies boolean',
    'true!',
    '<boolean>true',
  ])('establishes truthiness for %s', (source) => {
    expect(evaluate(source)).toBe('truthy')
  })

  it.each([
    'false',
    'null',
    '0',
    '-0',
    '+0',
    '0n',
    '0x0n',
    "''",
    '``',
    "'' + ''",
    "`${''}`",
    'void 0',
    'void value',
    '!true',
    '![]',
    '!{}',
    '!!0',
    '(false)',
    'false as boolean',
    'false satisfies boolean',
    'false!',
    '<boolean>false',
  ])('establishes falsiness for %s', (source) => {
    expect(evaluate(source)).toBe('falsy')
  })

  it.each([
    'value',
    'undefined',
    'NaN',
    'Infinity',
    '!value',
    '+value',
    '-value',
    '1 + 2',
    '1 === 1',
    'value()',
    'value.enabled',
    '`card-${value}`',
    'visible ? true : false',
    'value && true',
    'value || false',
    'value ?? true',
  ])('preserves uncertainty for %s', (source) => {
    expect(evaluate(source)).toBe('unknown')
  })

  it('bounds recursive expression depth', () => {
    const source = '('.repeat(70) + 'true' + ')'.repeat(70)

    expect(evaluate(source)).toBe('unknown')
  })
})
