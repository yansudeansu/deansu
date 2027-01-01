import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { analyzeClassExpressionEvidence } from '../src/class-expression-evidence.js'
import type { VueExpression } from '../src/expression.js'

function analyze(source: string, mode: 'normalized' | 'preserved' = 'normalized') {
  const expression: VueExpression = {
    ast: parseExpression(source, {
      plugins: ['typescript'],
      createParenthesizedExpressions: true,
    }),
    mapped: {
      value: source,
      ranges: Array.from({ length: source.length }, (_, index) => ({
        startOffset: index,
        endOffset: index + 1,
      })),
    },
    read(location) {
      return source.slice(location.range.start.offset, location.range.end.offset)
    },
    location(start, end) {
      if (start < 0 || end <= start || end > source.length) {
        return undefined
      }

      return {
        uri: 'file:///example.vue',
        range: {
          start: { offset: start, line: 0, column: start },
          end: { offset: end, line: 0, column: end },
        },
      }
    },
  }

  return analyzeClassExpressionEvidence(expression, mode)
}

describe('analyzeClassExpressionEvidence', () => {
  it.each([
    { source: "''", established: [] },
    { source: "'card active'", established: ['card', 'active'] },
    { source: 'null', established: [] },
    { source: 'false', established: [] },
    { source: 'true', established: [] },
    { source: '42', established: [] },
    { source: '42n', established: [] },
    { source: '[]', established: [] },
    { source: '[,,,]', established: [] },
    { source: "['card', 'active']", established: ['card', 'active'] },
    { source: "['card', ['active', ['label']]]", established: ['card', 'active', 'label'] },
    { source: "['card', null, false, 42, true, 'active']", established: ['card', 'active'] },
    { source: "['card', , 'active']", established: ['card', 'active'] },
    { source: "['card', 'card active']", established: ['card', 'active'] },
    { source: "['\\u00a0card\\u00a0', 'active']", established: ['card', 'active'] },
    { source: "['card\\u00a0active', 'label']", established: ['card\u00a0active', 'label'] },
    { source: "['card-' + 'active', 'label']", established: ['card-active', 'label'] },
    { source: "['card'] as string[]", established: ['card'] },
    { source: "(['card'])!", established: ['card'] },
  ])('establishes complete membership for $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([
    { source: 'value', established: [] },
    { source: 'undefined', established: [] },
    { source: "['card', value]", established: ['card'] },
    { source: "[value, 'card']", established: ['card'] },
    { source: "['card', ...values, 'active']", established: ['card', 'active'] },
    { source: "['card', [value, 'active']]", established: ['card', 'active'] },
    { source: "[`card-${value}`, 'active']", established: ['active'] },
    { source: "[`card ${value}`, 'active']", established: ['card', 'active'] },
    { source: '[...values]', established: [] },
  ])('preserves incomplete membership for $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      established,
      possible: [],
      complete: false,
    })
  })

  it.each([
    {
      source: '{ card: true }',
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: '[{ card: true }]',
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', { active: true, label: false }]",
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', { active: visible }]",
      established: ['card'],
      possible: ['active'],
      complete: true,
    },
    {
      source: "['card', { card: false }]",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', { ...values, active: true }]",
      established: ['card', 'active'],
      possible: [],
      complete: false,
    },
    {
      source: "true ? 'card' : 'active'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "false ? 'card' : 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "0 ? 'card' : 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "' ' ? 'card' : 'active'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "[] ? 'card' : 'active'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "true ? 'card' : value",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "visible ? 'card' : 'active'",
      established: [],
      possible: ['card', 'active'],
      complete: true,
    },
    {
      source: "visible ? 'card active' : 'card label'",
      established: ['card'],
      possible: ['active', 'label'],
      complete: true,
    },
    {
      source: "visible ? 'card' : { card: true }",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "visible ? 'card' : null",
      established: [],
      possible: ['card'],
      complete: true,
    },
    {
      source: "visible ? 'card' : value",
      established: [],
      possible: ['card'],
      complete: false,
    },
    {
      source: "visible ? ['card', value] : 'card'",
      established: ['card'],
      possible: [],
      complete: false,
    },
    {
      source: "['card', visible ? 'active' : 'label']",
      established: ['card'],
      possible: ['active', 'label'],
      complete: true,
    },
    {
      source: "visible ? { card: true, active: enabled } : ['card', 'label']",
      established: ['card'],
      possible: ['active', 'label'],
      complete: true,
    },
    {
      source: "visible ? '\u00a0card\u00a0' : 'card'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "visible ? (enabled ? 'card active' : 'card label') : 'card'",
      established: ['card'],
      possible: ['active', 'label'],
      complete: true,
    },
  ])(
    'combines object and conditional membership for $source',
    ({ source, established, possible, complete }) => {
      expect(analyze(source)).toEqual({
        established,
        possible,
        complete,
      })
    },
  )

  it.each([
    {
      source: "true && 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "false && 'active'",
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: "'card' && 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "'' && value",
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: "visible && 'active'",
      established: [],
      possible: ['active'],
      complete: true,
    },
    {
      source: 'visible && { active: enabled }',
      established: [],
      possible: ['active'],
      complete: true,
    },
    {
      source: 'visible && value',
      established: [],
      possible: [],
      complete: false,
    },
    {
      source: "'card' || 'active'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "'' || 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "false || 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "value || 'active'",
      established: [],
      possible: ['active'],
      complete: false,
    },
    {
      source: "['card'] || 'active'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "[] || 'active'",
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: "null ?? 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "(void 0) ?? 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "'' ?? 'active'",
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: "false ?? 'active'",
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: "0 ?? 'active'",
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: "'card' ?? 'active'",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "value ?? 'active'",
      established: [],
      possible: ['active'],
      complete: false,
    },
    {
      source: "(null as string | null) ?? 'active'",
      established: ['active'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', visible && 'active']",
      established: ['card'],
      possible: ['active'],
      complete: true,
    },
    {
      source: "visible && ['card', enabled && 'active']",
      established: [],
      possible: ['card', 'active'],
      complete: true,
    },
    {
      source: "['card', visible && 'card']",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: '!visible',
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: '-42',
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: 'void value',
      established: [],
      possible: [],
      complete: true,
    },
  ])(
    'evaluates logical and unary membership for $source',
    ({ source, established, possible, complete }) => {
      expect(analyze(source)).toEqual({
        established,
        possible,
        complete,
      })
    },
  )

  it.each([
    {
      source: "'\\u00a0card\\u00a0'",
      established: ['\u00a0card\u00a0'],
      possible: [],
      complete: true,
    },
    {
      source: "' card active '",
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: "'\\u00a0'",
      established: ['\u00a0'],
      possible: [],
      complete: true,
    },
    {
      source: "'\\u00a0' + 'card'",
      established: ['\u00a0card'],
      possible: [],
      complete: true,
    },
    {
      source: "'\\u00a0card ' + value",
      established: ['\u00a0card'],
      possible: [],
      complete: false,
    },
    {
      source: "value + ' card\\u00a0'",
      established: ['card\u00a0'],
      possible: [],
      complete: false,
    },
    {
      source: "['\\u00a0card\\u00a0']",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "{ '\\u00a0card\\u00a0': true }",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "true ? '\\u00a0card' : 'active'",
      established: ['\u00a0card'],
      possible: [],
      complete: true,
    },
    {
      source: "visible ? '\\u00a0card' : 'card'",
      established: [],
      possible: ['\u00a0card', 'card'],
      complete: true,
    },
    {
      source: "visible && '\\u00a0card'",
      established: [],
      possible: ['false', '0', 'NaN', '\u00a0card'],
      complete: true,
    },
    {
      source: "'\\u00a0card' || 'active'",
      established: ['\u00a0card'],
      possible: [],
      complete: true,
    },
    {
      source: "null ?? '\\u00a0card'",
      established: ['\u00a0card'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', visible && '\\u00a0active']",
      established: ['card'],
      possible: ['active'],
      complete: true,
    },
    {
      source: "'\\u00a0card' as string",
      established: ['\u00a0card'],
      possible: [],
      complete: true,
    },
  ])(
    'preserves direct string membership for $source',
    ({ source, established, possible, complete }) => {
      expect(analyze(source, 'preserved')).toEqual({
        established,
        possible,
        complete,
      })
    },
  )

  it('combines possible and established membership', () => {
    expect(analyze("['\\u00a0card ' + value, 'card']")).toEqual({
      established: ['card'],
      possible: ['\u00a0card'],
      complete: false,
    })
  })

  it('accounts for independently trimmed string boundaries', () => {
    const evidence = analyze("left + ' \\u00a0card\\u00a0 ' + right")

    expect(evidence.established).toEqual([])
    expect(evidence.possible).toHaveLength(4)
    expect(evidence.possible).toEqual(
      expect.arrayContaining(['\u00a0card\u00a0', 'card', 'card\u00a0', '\u00a0card']),
    )
    expect(evidence.complete).toBe(false)
  })

  it('retains both boundaries in preserved string mode', () => {
    expect(analyze("left + ' \\u00a0card\\u00a0 ' + right", 'preserved')).toEqual({
      established: ['\u00a0card\u00a0'],
      possible: [],
      complete: false,
    })
  })

  it.each([
    {
      source: "[...['card']]",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', ...['active', 'selected']]",
      established: ['card', 'active', 'selected'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', ...[], 'active']",
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: "[...['card', ...['active']]]",
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: "[...['card', , null, false, 'active']]",
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: "[...['card', { active: enabled }]]",
      established: ['card'],
      possible: ['active'],
      complete: true,
    },
    {
      source: "[...['card', visible && 'active']]",
      established: ['card'],
      possible: ['active'],
      complete: true,
    },
    {
      source: "[...['card', ...values], 'active']",
      established: ['card', 'active'],
      possible: [],
      complete: false,
    },
    {
      source: "[...(['card'] as string[])]",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "[...(['card'])!]",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "[...['\\u00a0card\\u00a0']]",
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "['card', ...'active']",
      established: ['card'],
      possible: [],
      complete: false,
    },
    {
      source: "[...(visible ? ['card'] : ['active'])]",
      established: [],
      possible: [],
      complete: false,
    },
    {
      source: '[...values]',
      established: [],
      possible: [],
      complete: false,
    },
  ])(
    'evaluates array spread membership for $source',
    ({ source, established, possible, complete }) => {
      expect(analyze(source)).toEqual({
        established,
        possible,
        complete,
      })
    },
  )

  it('normalizes array spreads in preserved string mode', () => {
    expect(analyze("[...['\\u00a0card\\u00a0']]", 'preserved')).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })

  it('bounds recursive array spread depth', () => {
    const source = '[...'.repeat(70) + "['card']" + ']'.repeat(70)

    expect(analyze(source)).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it.each(['normalized', 'preserved'] as const)(
    'accounts for typeof results in %s string mode',
    (mode) => {
      expect(analyze('typeof value', mode)).toEqual({
        established: [],
        possible: [
          'undefined',
          'object',
          'boolean',
          'number',
          'bigint',
          'string',
          'symbol',
          'function',
        ],
        complete: true,
      })
    },
  )

  it('combines typeof alternatives with established array membership', () => {
    expect(analyze("['card', 'string', typeof value]")).toEqual({
      established: ['card', 'string'],
      possible: ['undefined', 'object', 'boolean', 'number', 'bigint', 'symbol', 'function'],
      complete: true,
    })
  })

  it.each([
    {
      source: "typeof value ? 'card' : 'active'",
      established: ['card'],
    },
    {
      source: "typeof value && 'card'",
      established: ['card'],
    },
    {
      source: '{ card: typeof value }',
      established: ['card'],
    },
    {
      source: "!typeof value ? 'card' : 'active'",
      established: ['active'],
    },
    {
      source: '{ card: !typeof value }',
      established: [],
    },
  ])('accounts for typeof truthiness in $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([
    { source: 'false', established: ['false'] },
    { source: 'true', established: [] },
    { source: '0', established: ['0'] },
    { source: '1', established: [] },
    { source: '0n', established: ['0'] },
    { source: '1n', established: [] },
    { source: 'null', established: [] },
    { source: 'void 0', established: [] },
    { source: '!true', established: ['false'] },
    { source: '!false', established: [] },
    { source: "false && 'card'", established: ['false'] },
    { source: "0 && 'card'", established: ['0'] },
    { source: "0n && 'card'", established: ['0'] },
    { source: "null && 'card'", established: [] },
    { source: "false ?? 'card'", established: ['false'] },
    { source: "0 ?? 'card'", established: ['0'] },
    { source: "false || 'card'", established: ['card'] },
    { source: '(false as boolean)', established: ['false'] },
    { source: '[false, 0, 0n]', established: [] },
    { source: "['card', false, 0]", established: ['card'] },
  ])('accounts for preserved primitive membership in $source', ({ source, established }) => {
    expect(analyze(source, 'preserved')).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([
    {
      source: '!value',
      possible: ['false'],
    },
    {
      source: '+value',
      possible: ['0', 'NaN'],
    },
    {
      source: '-value',
      possible: ['0', 'NaN'],
    },
    {
      source: "enabled && 'card'",
      possible: ['false', '0', 'NaN', 'card'],
    },
    {
      source: "enabled ? false : 'card'",
      possible: ['false', 'card'],
    },
  ])('preserves primitive alternatives in $source', ({ source, possible }) => {
    expect(analyze(source, 'preserved')).toEqual({
      established: [],
      possible,
      complete: true,
    })
  })

  it('bounds recursive array depth', () => {
    const source = '['.repeat(70) + "'card'" + ']'.repeat(70)

    expect(analyze(source)).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('bounds array expression visits', () => {
    const source = '[' + Array.from({ length: 1100 }, () => "'card'").join(',') + ']'

    expect(analyze(source)).toEqual({
      established: ['card'],
      possible: [],
      complete: false,
    })
  })
})
