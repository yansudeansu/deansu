import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { classifyExpressionNullishness } from '../src/expression-value.js'

function classify(expression: string) {
  const root = parse(`<script lang="ts"></script>{(${expression})}`, { modern: true })

  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected expression tag')
  }

  return classifyExpressionNullishness(node.expression)
}

describe('classifyExpressionNullishness', () => {
  it.each([
    'null',
    'void 0',
    'void state',
    '(null)',
    'null as unknown',
    'null!',
    'null satisfies unknown',
  ])('recognizes nullish expression %s', (expression) => {
    expect(classify(expression)).toBe('nullish')
  })

  it.each([
    'false',
    'true',
    '0',
    '42',
    '0n',
    '42n',
    "''",
    "'card'",
    '[]',
    '{}',
    '() => null',
    'function () {}',
    '/card/',
    '``',
    '`card ${state}`',
    "'card' + state",
    'state + 1',
    'state === null',
    'typeof state',
    '!state',
    '+state',
    '-state',
    '~state',
    'delete state.card',
    'state++',
    '--state',
    'false as boolean',
    '0!',
    "'' satisfies string",
  ])('recognizes non-nullish expression %s', (expression) => {
    expect(classify(expression)).toBe('non-nullish')
  })

  it.each([
    'state',
    'undefined',
    'NaN',
    'state.card',
    'state?.card',
    'getValue()',
    'state ? null : false',
    'state && null',
    'state || false',
    'state ?? null',
    'state as unknown',
    'state!',
  ])('preserves unknown nullishness for %s', (expression) => {
    expect(classify(expression)).toBe('unknown')
  })

  it('bounds deeply nested transparent expressions', () => {
    const expression = `null${' as unknown'.repeat(70)}`

    expect(classify(expression)).toBe('unknown')
  })
})
