import { parse } from 'svelte/compiler'
import type { AST } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { resolveClassStringValue } from '../src/class-string-value.js'

function parseExpression(expression: string): AST.ExpressionTag['expression'] {
  const root = parse(`<script lang="ts"></script>{${expression}}`, { modern: true })
  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected an expression tag')
  }

  return node.expression
}

function resolve(expression: string): string | undefined {
  return resolveClassStringValue(parseExpression(expression))
}

describe('resolveClassStringValue', () => {
  it.each([
    ["'card'", 'card'],
    ["''", ''],
    ["' card '", ' card '],
    ["'card\\u00a0active'", 'card\u00a0active'],
    ["'card\\tactive'", 'card\tactive'],
    ["'card\\nactive'", 'card\nactive'],
    ["'c\\u0061rd'", 'card'],
    ["'card-' + 'active'", 'card-active'],
    ["('card' + '-') + 'active'", 'card-active'],
    ["'' + 'card'", 'card'],
    ['`card`', 'card'],
    ['``', ''],
    ["`card-${'active'}`", 'card-active'],
    ["`${'card'}-${'active'}`", 'card-active'],
    ["`${'card' + '-'}active`", 'card-active'],
    ["`card-${''}`", 'card-'],
    ["('card' as string)", 'card'],
    ["('card' satisfies string)", 'card'],
    ["'card'!", 'card'],
    ["('card-' as string) + 'active'", 'card-active'],
  ])('resolves %s', (expression, expected) => {
    expect(resolve(expression)).toBe(expected)
  })

  it.each([
    'value',
    'undefined',
    'null',
    'false',
    '42',
    '42n',
    '[]',
    '({})',
    '(/card/)',
    'getValue()',
    'object.value',
    "'card-' + value",
    "'card-' + 42",
    "'card' - 'active'",
    '`card-${value}`',
    '`card-${42}`',
    "condition ? 'card' : 'active'",
    "value || 'card'",
    "value ?? 'card'",
  ])('preserves uncertainty for %s', (expression) => {
    expect(resolve(expression)).toBeUndefined()
  })

  it('accepts strings at the length limit', () => {
    const value = 'a'.repeat(65536)

    expect(resolve(JSON.stringify(value))).toBe(value)
  })

  it('rejects strings beyond the length limit', () => {
    const value = 'a'.repeat(65537)

    expect(resolve(JSON.stringify(value))).toBeUndefined()
  })

  it('limits concatenated string length', () => {
    const left = JSON.stringify('a'.repeat(32768))
    const right = JSON.stringify('b'.repeat(32769))

    expect(resolve(`${left} + ${right}`)).toBeUndefined()
  })

  it('limits template string length', () => {
    const value = 'a'.repeat(65537)

    expect(resolve('`' + value + '`')).toBeUndefined()
  })

  it('limits recursive expression resolution', () => {
    const expression = Array.from({ length: 65 }, () => "'a'").join(' + ')

    expect(resolve(expression)).toBeUndefined()
  })

  it('limits total expression visits', () => {
    let expression = "'a'"

    for (let depth = 0; depth < 10; depth += 1) {
      expression = `(${expression} + ${expression})`
    }

    expect(resolve(expression)).toBeUndefined()
  })
})
