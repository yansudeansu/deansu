import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { resolveInterpolationValue } from '../src/interpolation-value.js'

function resolve(expression: string): string | undefined {
  const root = parse(`<script lang="ts"></script>{(${expression})}`, { modern: true })

  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected an expression tag')
  }

  return resolveInterpolationValue(node.expression)
}

describe('resolveInterpolationValue', () => {
  describe('primitive coercion', () => {
    it.each([
      ["'card'", 'card'],
      ["''", ''],
      ["' card active '", ' card active '],
      ['true', 'true'],
      ['false', 'false'],
      ['0', '0'],
      ['42', '42'],
      ['1.5', '1.5'],
      ['42n', '42'],
      ['null', ''],
      ['void value', ''],
      ['!true', 'false'],
      ['!false', 'true'],
      ['!0', 'true'],
      ['![]', 'false'],
      ['!{}', 'false'],
    ])('resolves %s to %j', (expression, expected) => {
      expect(resolve(expression)).toBe(expected)
    })
  })

  describe('string composition', () => {
    it.each([
      ["'card-' + 'active'", 'card-active'],
      ['`card active`', 'card active'],
      ["`card-${'active'}`", 'card-active'],
      ["`card-${'active' + '-label'}`", 'card-active-label'],
      ["'card' + ' ' + 'active'", 'card active'],
    ])('resolves composed string %s', (expression, expected) => {
      expect(resolve(expression)).toBe(expected)
    })
  })

  describe('array stringification', () => {
    it.each([
      ['[]', ''],
      ["['card']", 'card'],
      ["['card', 'active']", 'card,active'],
      ["['card', null, 'active']", 'card,,active'],
      ["['card', void value, 'active']", 'card,,active'],
      ["['card', , 'active']", 'card,,active'],
      ['[,,]', ','],
      ['[false, true, 0, 42]', 'false,true,0,42'],
      ["[['card', 'active'], 'label']", 'card,active,label'],
      ["[[], 'card', []]", ',card,'],
      ["['card active', 'label']", 'card active,label'],
      ["['', 'card', '']", ',card,'],
    ])('stringifies %s without class normalization', (expression, expected) => {
      expect(resolve(expression)).toBe(expected)
    })
  })

  describe('conditional values', () => {
    it.each([
      ["true ? 'card' : 'active'", 'card'],
      ["false ? 'card' : 'active'", 'active'],
      ["0 ? 'card' : 'active'", 'active'],
      ["[] ? 'card' : 'active'", 'card'],
      ["condition ? 'card' : 'card'", 'card'],
      ["condition ? null : ''", ''],
      ["condition ? 42 : '42'", '42'],
      ["condition ? ['card', 'active'] : 'card,active'", 'card,active'],
    ])('resolves conditional interpolation %s', (expression, expected) => {
      expect(resolve(expression)).toBe(expected)
    })
  })

  describe('transparent TypeScript wrappers', () => {
    it.each([
      ["'card' as string", 'card'],
      ["'card' satisfies string", 'card'],
      ["('card')!", 'card'],
      ["(['card', 'active'] as string[])", 'card,active'],
      ['(42 as number)', '42'],
    ])('resolves wrapped expression %s', (expression, expected) => {
      expect(resolve(expression)).toBe(expected)
    })
  })

  describe('unsupported values', () => {
    it.each([
      'value',
      'undefined',
      'getValue()',
      'object.value',
      '({ active: true })',
      '({ toString() { return "card" } })',
      "['card', value]",
      "['card', ...values]",
      "[...['card', 'active']]",
      '[{ active: true }]',
      "condition ? 'card' : 'active'",
      'condition ? null : false',
      '!value',
      '+value',
      '-42',
      '1 + 2',
      "value || 'card'",
      '`card-${value}`',
      '(/card/)',
    ])('leaves unsupported interpolation %s unresolved', (expression) => {
      expect(resolve(expression)).toBeUndefined()
    })
  })

  describe('analysis budgets', () => {
    it('accepts ordinary nested arrays', () => {
      const expression = '['.repeat(16) + "'card'" + ']'.repeat(16)

      expect(resolve(expression)).toBe('card')
    })

    it('bounds recursive array traversal', () => {
      const expression = '['.repeat(65) + "'card'" + ']'.repeat(65)

      expect(resolve(expression)).toBeUndefined()
    })

    it('accepts arrays within the visit budget', () => {
      const entries = Array.from({ length: 512 }, () => "'card'")

      expect(resolve(`[${entries.join(',')}]`)).toBe(
        Array.from({ length: 512 }, () => 'card').join(','),
      )
    })

    it('bounds total array visits', () => {
      const entries = Array.from({ length: 1024 }, () => "'card'")

      expect(resolve(`[${entries.join(',')}]`)).toBeUndefined()
    })

    it('counts sparse array entries toward the visit budget', () => {
      expect(resolve('[' + ','.repeat(1024) + ']')).toBeUndefined()
    })

    it('accepts strings at the length limit', () => {
      const value = 'a'.repeat(65536)

      expect(resolve(JSON.stringify(value))).toBe(value)
    })

    it('rejects strings exceeding the length limit', () => {
      const value = 'a'.repeat(65537)

      expect(resolve(JSON.stringify(value))).toBeUndefined()
    })

    it('counts array separators toward the length limit', () => {
      const left = 'a'.repeat(32768)
      const right = 'b'.repeat(32768)

      expect(resolve(`[${JSON.stringify(left)},${JSON.stringify(right)}]`)).toBeUndefined()
    })
  })
})
