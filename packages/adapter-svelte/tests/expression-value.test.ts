import { parse } from 'svelte/compiler'
import type { AST } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { classifyExpressionValue } from '../src/expression-value.js'

function parseExpression(expression: string): AST.ExpressionTag['expression'] {
  const root = parse(`<script lang="ts"></script>{${expression}}`, { modern: true })
  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected an expression tag')
  }

  return node.expression
}

describe('classifyExpressionValue', () => {
  it.each([
    'true',
    '1',
    '-1',
    '42n',
    "'card'",
    '[]',
    '[false]',
    '({})',
    '({ card: false })',
    '(() => false)',
    '(function () {})',
    '(/card/)',
    '`card`',
    '`card ${value}`',
    'typeof value',
    '!false',
    '!0',
    '!null',
    '!!true',
    '(true as boolean)',
    '(true satisfies boolean)',
  ])('classifies %s as truthy', (expression) => {
    expect(classifyExpressionValue(parseExpression(expression))).toBe('truthy')
  })

  it.each([
    'false',
    '!true',
    '!1',
    '![]',
    '!({})',
    '!!false',
    '(false as boolean)',
    '(false satisfies boolean)',
    'false!',
  ])('classifies %s as strict false', (expression) => {
    expect(classifyExpressionValue(parseExpression(expression))).toBe('false')
  })

  it.each([
    '0',
    '-0',
    '+0',
    '0n',
    'null',
    "''",
    '``',
    'void value',
    '(0 as number)',
    '(null as unknown)',
  ])('classifies %s as other falsy', (expression) => {
    expect(classifyExpressionValue(parseExpression(expression))).toBe('other-falsy')
  })

  it.each([
    'value',
    'undefined',
    'NaN',
    'getValue()',
    'object.value',
    '!value',
    '+value',
    '-value',
    '`${value}`',
    'condition ? true : false',
    'left && right',
    'left || right',
    'left ?? right',
  ])('preserves uncertainty for %s', (expression) => {
    expect(classifyExpressionValue(parseExpression(expression))).toBe('unknown')
  })

  it('limits recursive expression classification', () => {
    const expression = parseExpression('!'.repeat(65) + 'true')

    expect(classifyExpressionValue(expression)).toBe('unknown')
  })
})
