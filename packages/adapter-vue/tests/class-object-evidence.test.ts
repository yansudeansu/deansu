import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { analyzeClassObjectEvidence } from '../src/class-object-evidence.js'

function analyze(source: string) {
  const node = parseExpression(source, {
    plugins: ['typescript'],
    createParenthesizedExpressions: true,
  })

  if (node.type !== 'ObjectExpression') {
    throw new Error('Expected an object expression')
  }

  return analyzeClassObjectEvidence(node)
}

describe('analyzeClassObjectEvidence', () => {
  it.each([
    { source: '{}', established: [] },
    { source: '{ card: true }', established: ['card'] },
    { source: '{ card: false }', established: [] },
    { source: '{ card: null }', established: [] },
    { source: '{ card: 0 }', established: [] },
    { source: '{ card: 1 }', established: ['card'] },
    { source: "{ card: '' }", established: [] },
    { source: "{ card: ' ' }", established: ['card'] },
    { source: '{ card: [] }', established: ['card'] },
    { source: '{ card: {} }', established: ['card'] },
    { source: '{ card: !false }', established: ['card'] },
    { source: '{ card: true, card: false }', established: [] },
    { source: '{ card: false, card: true }', established: ['card'] },
    { source: '{ card() {} }', established: ['card'] },
    { source: '{ async card() {} }', established: ['card'] },
    { source: '{ *card() {} }', established: ['card'] },
    { source: '{ card: false, card() {} }', established: ['card'] },
    { source: '{ card() {}, card: false }', established: [] },
    { source: '{ ...{ card() {} } }', established: ['card'] },
    {
      source: "{ 'card active': true, label: true }",
      established: ['card', 'active', 'label'],
    },
    {
      source: "{ ['card-' + 'active']: true }",
      established: ['card-active'],
    },
    {
      source: '{ card: true, 10: true, 2: true }',
      established: ['2', '10', 'card'],
    },
    {
      source: "{ '\\u00a0card\\u00a0': true }",
      established: ['card'],
    },
    {
      source: "{ 'card\\u00a0': true, active: true }",
      established: ['card\u00a0', 'active'],
    },
    {
      source: "{ '\\u00a0card': true, 1: true }",
      established: ['1', '\u00a0card'],
    },
  ])('establishes complete membership for $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([
    {
      source: '{ card: value }',
      established: [],
      possible: ['card'],
    },
    {
      source: '{ get card() { return value } }',
      established: [],
      possible: ['card'],
    },
    {
      source: '{ get card() { return value }, active() {} }',
      established: ['active'],
      possible: ['card'],
    },
    {
      source: '{ card: true, active: value }',
      established: ['card'],
      possible: ['active'],
    },
    {
      source: "{ 'card active': value, card: true }",
      established: ['card'],
      possible: ['active'],
    },
    {
      source: "{ 'card\\u00a0': true, active: value }",
      established: [],
      possible: ['card', 'card\u00a0', 'active'],
    },
    {
      source: "{ card: value, '\\u00a0active': true }",
      established: [],
      possible: ['active', 'card', '\u00a0active'],
    },
  ])('accounts for finite alternatives in $source', ({ source, established, possible }) => {
    expect(analyze(source)).toEqual({
      established,
      possible,
      complete: true,
    })
  })

  it.each([
    {
      source: '{ card: true, ...values }',
      established: [],
      possible: ['card'],
    },
    {
      source: '{ ...values, card: true }',
      established: ['card'],
      possible: [],
    },
    {
      source: '{ card: false, [key]: true }',
      established: [],
      possible: ['card'],
    },
    {
      source: '{ [key]: true, card: false }',
      established: [],
      possible: [],
    },
    {
      source: '{ __proto__: prototype, card: true }',
      established: ['card'],
      possible: [],
    },
    {
      source: "{ ...values, '\\u00a0card': true }",
      established: [],
      possible: ['\u00a0card', 'card'],
    },
  ])('preserves incomplete membership for $source', ({ source, established, possible }) => {
    expect(analyze(source)).toEqual({
      established,
      possible,
      complete: false,
    })
  })

  it('accounts for independently trimmed object key boundaries', () => {
    const evidence = analyze("{ ...values, '\\u00a0card\\u00a0': true }")

    expect(evidence.established).toEqual([])
    expect(evidence.possible).toHaveLength(4)
    expect(evidence.possible).toEqual(
      expect.arrayContaining(['\u00a0card\u00a0', 'card', 'card\u00a0', '\u00a0card']),
    )
    expect(evidence.complete).toBe(false)
  })

  it('accounts for independently trimmed optional object key boundaries', () => {
    const evidence = analyze("{ ...values, '\\u00a0card\\u00a0': enabled }")

    expect(evidence.established).toEqual([])
    expect(evidence.possible).toHaveLength(4)
    expect(evidence.possible).toEqual(
      expect.arrayContaining(['\u00a0card\u00a0', 'card', 'card\u00a0', '\u00a0card']),
    )
    expect(evidence.complete).toBe(false)
  })

  it.each([
    {
      source: '{ ...{ card: true }, active: true }',
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: '{ card: true, ...{ card: false } }',
      established: [],
      possible: [],
      complete: true,
    },
    {
      source: '{ ...{ card: false }, card: true }',
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: '{ ...{ card: true, active: enabled } }',
      established: ['card'],
      possible: ['active'],
      complete: true,
    },
    {
      source: '{ ...{ ...{ card: true }, active: true } }',
      established: ['card', 'active'],
      possible: [],
      complete: true,
    },
    {
      source: '{ ...({ card: true } as object) }',
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: '{ card: true, ...{ ...values, active: true } }',
      established: ['active'],
      possible: ['card'],
      complete: false,
    },
    {
      source: '{ ...{ card: false, ...values }, card: true }',
      established: ['card'],
      possible: [],
      complete: false,
    },
    {
      source: '{ ...{ __proto__: prototype, card: true } }',
      established: ['card'],
      possible: [],
      complete: true,
    },
    {
      source: "{ ...{ ['__proto__']: true } }",
      established: ['__proto__'],
      possible: [],
      complete: true,
    },
    {
      source: "{ ...{ 'card\\u00a0': true }, active: true }",
      established: ['card\u00a0', 'active'],
      possible: [],
      complete: true,
    },
  ])(
    'evaluates literal object spread membership for $source',
    ({ source, established, possible, complete }) => {
      expect(analyze(source)).toEqual({
        established,
        possible,
        complete,
      })
    },
  )

  it('preserves complete ordinary membership beyond the alternative limit', () => {
    expect(analyze('{ card: true, a, b, c, d, e, f }')).toEqual({
      established: ['card'],
      possible: ['a', 'b', 'c', 'd', 'e', 'f'],
      complete: true,
    })
  })

  it('preserves whitespace uncertainty beyond the alternative limit', () => {
    expect(analyze("{ 'card\\u00a0': true, a, b, c, d, e, f }")).toEqual({
      established: [],
      possible: ['card\u00a0', 'card', 'a', 'b', 'c', 'd', 'e', 'f'],
      complete: false,
    })
  })
})
