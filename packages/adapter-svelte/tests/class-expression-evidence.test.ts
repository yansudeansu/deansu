import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeClassExpressionEvidence } from '../src/class-expression-evidence.js'
import { createSvelteSource } from '../src/source.js'

function analyze(expression: string) {
  const source = createSvelteSource({
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content: `<script lang="ts"></script>{(${expression})}`,
  })

  const root = parse(source.content, { modern: true })
  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected an expression tag')
  }

  return analyzeClassExpressionEvidence(node.expression, source)
}

describe('analyzeClassExpressionEvidence', () => {
  describe('direct primitive values', () => {
    it.each([
      ["'card'", ['card']],
      ["'card active'", ['card', 'active']],
      ["' card card '", ['card']],
      ["''", []],
      ['null', []],
      ['void value', []],
      ['false', ['false']],
      ['true', ['true']],
      ['0', ['0']],
      ['42', ['42']],
      ['42n', ['42']],
      ['-42', ['-42']],
      ['+42', ['42']],
      ['~0', ['-1']],
      ["'card\\u00a0active'", ['card\u00a0active']],
      ["'card\\tactive'", ['card', 'active']],
      ["'c\\u0061rd'", ['card']],
    ])('establishes membership for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('collection values', () => {
    it.each([
      ['[]', []],
      ['[false, true, null, 0, 42]', ['42']],
      ['[42n, 0n]', []],
      ["['card', , 'active']", ['card', 'active']],
      ["['card', ['active', ['label']]]", ['card', 'active', 'label']],
      ["['card', 'card']", ['card']],
      ["['card', ...['active', 'label']]", ['card', 'active', 'label']],
      ["[...[], 'card']", ['card']],
      ["['card', ...(['active'] as string[])]", ['card', 'active']],
      ["['card', !value, void value]", ['card']],
      ["['card', -42, +0]", ['card', '-42']],
    ])('establishes collection membership for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('ordered object contributions', () => {
    it.each([
      ['({ card: true })', ['card']],
      ['({ card: false })', []],
      ["['card', { card: false }]", []],
      ["['card', { card: 0 }]", ['card']],
      ["['card', { card: null }]", ['card']],
      ["['card', { card: '' }]", ['card']],
      ["['card', { card: false }, 'card']", ['card']],
      ["['card active', { card: false }]", ['active']],
      ["['card', { card: false, active: true }]", ['active']],
      ["['card', { ...{ card: false } }]", []],
      ["['card', ...[{ card: false }]]", []],
      ["['card', { card: false }, { card: true }]", ['card']],
    ])('applies ordered contributions for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })

    it('preserves uncertainty for conditional object keys', () => {
      expect(analyze('({ card: value })')).toEqual(createClassEvidence([], ['card'], true))
    })

    it('downgrades earlier membership when removal is uncertain', () => {
      expect(analyze("['card', { card: value }]")).toEqual(createClassEvidence([], ['card'], true))
    })

    it('restores membership through a subsequent known addition', () => {
      expect(analyze("['card', { card: value }, 'card']")).toEqual(
        createClassEvidence(['card'], [], true),
      )
    })
  })

  describe('string composition', () => {
    it.each([
      ["'card' + '-active'", ['card-active']],
      ["`card-${'active'}`", ['card-active']],
      ["`${'card'} ${'active'}`", ['card', 'active']],
      ["['base', 'card' + '-active']", ['base', 'card-active']],
    ])('resolves exact composition for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })

    it.each([
      ['`card ${value}`', ['card']],
      ['`card-${value}`', []],
      ['`${value} active`', ['active']],
      ['`card ${value} active`', ['card', 'active']],
      ["'card ' + value", ['card']],
      ["value + ' active'", ['active']],
      ["'card-' + value", []],
      ["['base', `card ${value}`]", ['base', 'card']],
      ["['base', `card-${value}`]", ['base']],
      ["['base', `card ${value}`, { base: false }]", ['card']],
      ["['base', `card ${value}`, { card: false }]", ['base']],
      ["['base', `card ${value}`, 'active']", ['base', 'card', 'active']],
      ["'c\\u0061rd ' + value", ['card']],
    ])('preserves independent membership for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], false))
    })
  })

  describe('conditional expressions', () => {
    it.each([
      ["true ? 'card' : 'active'", ['card'], [], true],
      ["false ? 'card' : 'active'", ['active'], [], true],
      ["0 ? 'card' : 'active'", ['active'], [], true],
      ["[] ? 'card' : 'active'", ['card'], [], true],
      ["condition ? 'card' : 'active'", [], ['card', 'active'], true],
      ["condition ? 'card' : 'card'", ['card'], [], true],
      ["condition ? 'card active' : 'card pending'", ['card'], ['active', 'pending'], true],
      ["condition ? 'card' : null", [], ['card'], true],
      ["['base', condition ? 'card' : 'active']", ['base'], ['card', 'active'], true],
      ["['base', condition ? { base: false } : 'active']", [], ['base', 'active'], true],
      ["['base', condition ? { base: false } : { base: false }]", [], [], true],
      ["['base', condition ? { base: false } : null, 'base']", ['base'], [], true],
      ["condition ? 'card' : `card ${value}`", ['card'], [], false],
    ])('merges conditional membership for %s', (expression, established, possible, complete) => {
      expect(analyze(expression)).toEqual(createClassEvidence(established, possible, complete))
    })
  })

  describe('logical expressions', () => {
    it.each([
      ["true && 'card'", ['card'], [], true],
      ["false && 'card'", ['false'], [], true],
      ["0 && 'card'", ['0'], [], true],
      ["null && 'card'", [], [], true],
      ["'' && 'card'", [], [], true],
      ["'base' && 'card'", ['card'], [], true],
      ["'base' || 'card'", ['base'], [], true],
      ["false || 'card'", ['card'], [], true],
      ["0 || 'card'", ['card'], [], true],
      ["[] || 'card'", [], [], true],
      ["condition && 'card'", [], ['false', '0', 'NaN', 'card'], true],
      ["[condition && 'card']", [], ['card'], true],
      ["['base', condition && 'card']", ['base'], ['card'], true],
      ["['base', condition && { base: false }]", [], ['base'], true],
      ["['base', false && { base: false }]", ['base'], [], true],
      ["['base', true && { base: false }]", [], [], true],
      ["['base', condition || 'card']", [], ['base', 'card'], false],
      ["['base', condition && `card ${value}`]", ['base'], ['card'], false],
    ])('merges logical membership for %s', (expression, established, possible, complete) => {
      expect(analyze(expression)).toEqual(createClassEvidence(established, possible, complete))
    })
  })

  describe('nullish expressions', () => {
    it.each([
      ["null ?? 'card'", ['card'], [], true],
      ["(void value) ?? 'card'", ['card'], [], true],
      ["false ?? 'card'", ['false'], [], true],
      ["0 ?? 'card'", ['0'], [], true],
      ["'' ?? 'card'", [], [], true],
      ["'base' ?? 'card'", ['base'], [], true],
      ["[] ?? 'card'", [], [], true],
      ["({ base: true }) ?? 'card'", ['base'], [], true],
      ["value ?? 'card'", [], ['card'], false],
      ["`base ${value}` ?? 'card'", ['base'], [], false],
      ["['base', null ?? { base: false }]", [], [], true],
      ["['base', false ?? { base: false }]", ['base'], [], true],
      ["['base', value ?? { base: false }]", [], ['base'], false],
    ])('merges nullish membership for %s', (expression, established, possible, complete) => {
      expect(analyze(expression)).toEqual(createClassEvidence(established, possible, complete))
    })
  })

  describe('unary expression alternatives', () => {
    it.each([
      ['!true', ['false'], [], true],
      ['!false', ['true'], [], true],
      ['!null', ['true'], [], true],
      ['![]', ['false'], [], true],
      ['!value', [], ['true', 'false'], true],
      ['[!value]', [], [], true],
      ["['base', !value]", ['base'], [], true],
      ['delete object.property', [], ['true', 'false'], true],
      ["['base', delete object.property]", ['base'], [], true],
      [
        'typeof value',
        [],
        ['undefined', 'object', 'boolean', 'number', 'bigint', 'string', 'symbol', 'function'],
        true,
      ],
      [
        "['base', typeof value]",
        ['base'],
        ['undefined', 'object', 'boolean', 'number', 'bigint', 'string', 'symbol', 'function'],
        true,
      ],
    ])('establishes unary membership for %s', (expression, established, possible, complete) => {
      expect(analyze(expression)).toEqual(createClassEvidence(established, possible, complete))
    })
  })

  describe('unknown contributions', () => {
    it.each([
      ['value', [], [], false],
      ['getClasses()', [], [], false],
      ['object.classes', [], [], false],
      ["['base', value]", [], ['base'], false],
      ["[value, 'base']", ['base'], [], false],
      ["['base', value, 'active']", ['active'], ['base'], false],
      ["['base', ...values]", [], ['base'], false],
      ["[...values, 'base']", ['base'], [], false],
      ["['base', ...values, 'base']", ['base'], [], false],
      ["['base', [value]]", [], ['base'], false],
      ["['base', { ...values }]", [], ['base'], false],
      ["['base', { [key]: true }]", [], ['base'], false],
      ["['base', { [key]: false }]", [], ['base'], false],
      ["['base', value, { base: false }]", [], [], false],
      ["['base', value, { base: true }]", ['base'], [], false],
      ["['base', `card ${value}`]", ['base', 'card'], [], false],
      ["['base', `card ${value}`, value]", [], ['base', 'card'], false],
      ["['base', `card ${value}`, { card: false }, 'active']", ['base', 'active'], [], false],
    ])('preserves uncertainty for %s', (expression, established, possible, complete) => {
      expect(analyze(expression)).toEqual(createClassEvidence(established, possible, complete))
    })
  })

  describe('whitespace-sensitive collection membership', () => {
    it.each([
      ['\\v', '\v'],
      ['\\u00a0', '\u00a0'],
      ['\\ufeff', '\ufeff'],
    ])('preserves CSS membership with separator %s', (escaped, separator) => {
      const token = `card${separator}active`
      const expression = `'card${escaped}active'`

      expect(analyze(`[${expression}]`)).toEqual(createClassEvidence([token], [], true))

      expect(analyze(`[${expression}, { unrelated: false }]`)).toEqual(
        createClassEvidence([token], [], true),
      )

      expect(analyze(`[${expression}, { card: false }]`)).toEqual(
        createClassEvidence([], [token], false),
      )

      expect(analyze(`[${expression}, { active: false }]`)).toEqual(
        createClassEvidence([], [token], false),
      )

      expect(analyze(`[${expression}, { card: value }]`)).toEqual(
        createClassEvidence([], [token, 'card'], false),
      )

      expect(analyze(`[${expression}, { card: false }, ${expression}]`)).toEqual(
        createClassEvidence([token], [], false),
      )

      expect(analyze(`[${expression}, { card: false }, 'label']`)).toEqual(
        createClassEvidence(['label'], [token], false),
      )
    })

    it('preserves independent membership during sensitive removals', () => {
      expect(analyze("['base card\\u00a0active', { card: false }]")).toEqual(
        createClassEvidence(['base'], ['card\u00a0active'], false),
      )
    })

    it('retains uncertainty across partial strings and sensitive removals', () => {
      expect(analyze("['base', `card\\u00a0active ${value}`, { card: false }]")).toEqual(
        createClassEvidence(['base'], ['card\u00a0active'], false),
      )
    })

    it('preserves ordinary CSS whitespace removal semantics', () => {
      expect(analyze("['base card\\tactive', { card: false }]")).toEqual(
        createClassEvidence(['base', 'active'], [], true),
      )
    })
  })

  describe('unresolved numeric unary expressions', () => {
    it.each(['+value', '-value', '~value'])(
      'preserves incomplete direct membership for %s',
      (expression) => {
        expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
      },
    )

    it.each(['+value', '-value', '~value'])(
      'preserves earlier collection membership for %s',
      (expression) => {
        expect(analyze(`['base', ${expression}]`)).toEqual(createClassEvidence(['base'], [], false))
      },
    )

    it.each(['+value', '-value', '~value'])(
      'preserves subsequent collection membership for %s',
      (expression) => {
        expect(analyze(`['base', ${expression}, 'active']`)).toEqual(
          createClassEvidence(['base', 'active'], [], false),
        )
      },
    )

    it('preserves subsequent explicit removal', () => {
      expect(analyze("['base', +value, { base: false }]")).toEqual(
        createClassEvidence([], [], false),
      )
    })

    it('preserves arbitrary uncertainty from function results', () => {
      expect(analyze("['base', getValue()]")).toEqual(createClassEvidence([], ['base'], false))
    })
  })

  describe('analysis budgets', () => {
    it('supports ordinary nested collections', () => {
      const expression = '['.repeat(16) + "'card'" + ']'.repeat(16)

      expect(analyze(expression)).toEqual(createClassEvidence(['card'], [], true))
    })

    it('bounds recursive collection analysis', () => {
      const expression = '['.repeat(65) + "'card'" + ']'.repeat(65)

      expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
    })

    it('preserves subsequent additions after depth exhaustion', () => {
      const nested = '['.repeat(65) + "'card'" + ']'.repeat(65)

      expect(analyze(`[${nested}, 'active']`)).toEqual(createClassEvidence(['active'], [], false))
    })

    it('supports collections within the visit budget', () => {
      const entries = Array.from({ length: 512 }, () => "'card'")

      expect(analyze(`[${entries.join(',')}]`)).toEqual(createClassEvidence(['card'], [], true))
    })

    it('bounds total collection visits', () => {
      const entries = Array.from({ length: 1024 }, () => "'card'")

      expect(analyze(`[${entries.join(',')}]`)).toEqual(createClassEvidence([], ['card'], false))
    })

    it('counts sparse array entries toward the visit budget', () => {
      const holes = ','.repeat(1024)

      expect(analyze(`['card',${holes}'active']`)).toEqual(createClassEvidence([], ['card'], false))
    })

    it('bounds recursive array spreads', () => {
      let expression = "['card']"

      for (let depth = 0; depth < 65; depth += 1) {
        expression = `[...${expression}]`
      }

      expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
    })

    it('accepts composed strings at the length limit', () => {
      const left = 'a'.repeat(32768)
      const right = 'b'.repeat(32768)

      expect(analyze(`${JSON.stringify(left)} + ${JSON.stringify(right)}`)).toEqual(
        createClassEvidence([left + right], [], true),
      )
    })

    it('rejects oversized composed strings in both analysis paths', () => {
      const left = 'a'.repeat(32768)
      const right = 'b'.repeat(32769)

      expect(analyze(`${JSON.stringify(left)} + ${JSON.stringify(right)}`)).toEqual(
        createClassEvidence([], [], false),
      )
    })

    it('preserves earlier membership when string analysis is exhausted', () => {
      const value = 'a'.repeat(65537)

      expect(analyze("['base', `" + value + '`]')).toEqual(createClassEvidence(['base'], [], false))
    })

    it('bounds partially resolved template string length', () => {
      const expression = '`card ${value} ' + 'a'.repeat(65537) + '`'

      expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
    })

    it('bounds partially resolved template fragment visits', () => {
      const expression = '`card ' + '${value} '.repeat(1024) + '`'

      expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
    })

    it('bounds recursive string composition in both analysis paths', () => {
      const expression = Array.from({ length: 65 }, () => "'card '").join(' + ')

      expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
    })

    it('bounds total string composition visits in both analysis paths', () => {
      let expression = "'card '"

      for (let depth = 0; depth < 10; depth += 1) {
        expression = `(${expression} + ${expression})`
      }

      expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
    })
  })

  describe('transparent TypeScript wrappers', () => {
    it.each([
      ["'card' as string", ['card']],
      ["'card' satisfies string", ['card']],
      ["'card'!", ['card']],
      ["['card'] as string[]", ['card']],
      ['({ card: true } as Record<string, boolean>)', ['card']],
    ])('preserves membership for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })
  })
})
