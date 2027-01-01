import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { analyzeAttributeObjectEvidence } from '../src/attribute-object-evidence.js'
import type { VueExpression } from '../src/expression.js'

function analyze(source: string, mode: 'normalized' | 'preserved' = 'preserved') {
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

  return analyzeAttributeObjectEvidence(expression, mode)
}

describe('analyzeAttributeObjectEvidence', () => {
  it.each([
    '{}',
    "{ id: 'card' }",
    "{ style: { color: 'red' } }",
    "{ ...{ id: 'card' } }",
    "{ ['id']: 'card' }",
  ])('establishes absent class properties in %s', (source) => {
    expect(analyze(source)).toEqual({
      presence: 'absent',
      evidence: {
        established: [],
        possible: [],
        complete: true,
      },
      competingProperties: 'absent',
    })
  })

  it.each([
    { source: "{ class: '' }", established: [] },
    { source: '{ class: null }', established: [] },
    { source: '{ class: false }', established: ['false'] },
    { source: '{ class: 0 }', established: ['0'] },
    { source: "{ class: 'card' }", established: ['card'] },
    { source: "{ 'class': 'card' }", established: ['card'] },
    { source: "{ ['class']: 'card' }", established: ['card'] },
    { source: "{ ['cl' + 'ass']: 'card' }", established: ['card'] },
    { source: "{ class: ['card', 'active'] }", established: ['card', 'active'] },
    { source: '{ class: { card: true } }', established: ['card'] },
    { source: "{ class: 'old', class: 'card' }", established: ['card'] },
    { source: "{ ...{ class: 'card' } }", established: ['card'] },
    {
      source: "{ class: 'old', ...{ class: 'card' } }",
      established: ['card'],
    },
    {
      source: "({ class: 'card' } as object)",
      established: ['card'],
    },
    {
      source: "({ class: 'card' })!",
      established: ['card'],
    },
    {
      source: "{ class: '\\u00a0card\\u00a0' }",
      established: ['\u00a0card\u00a0'],
    },
  ])('establishes explicit class contributions in $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      presence: 'present',
      evidence: {
        established,
        possible: [],
        complete: true,
      },
      competingProperties: 'absent',
    })
  })

  it.each([
    'attributes',
    'getAttributes()',
    '{ ...attributes }',
    "{ [key]: 'card' }",
    '{ __proto__: prototype }',
  ])('preserves unknown property presence in %s', (source) => {
    expect(analyze(source)).toEqual({
      presence: 'unknown',
      evidence: {
        established: [],
        possible: [],
        complete: false,
      },
      competingProperties: 'unknown',
    })
  })

  it.each([
    "{ class: 'card', ...attributes }",
    "{ class: 'card', [key]: value }",
    "{ ...{ class: 'card', ...attributes } }",
  ])('preserves possible overwritten membership in %s', (source) => {
    expect(analyze(source)).toEqual({
      presence: 'present',
      evidence: {
        established: [],
        possible: ['card'],
        complete: false,
      },
      competingProperties: 'unknown',
    })
  })

  it.each([
    "{ ...attributes, class: 'card' }",
    "{ [key]: value, class: 'card' }",
    "{ ...{ ...attributes }, class: 'card' }",
    "{ __proto__: prototype, class: 'card' }",
  ])('separates established class values from unknown aliases in %s', (source) => {
    expect(analyze(source)).toEqual({
      presence: 'present',
      evidence: {
        established: ['card'],
        possible: [],
        complete: true,
      },
      competingProperties: 'unknown',
    })
  })

  it.each(['className', 'CLASS', '.class', '^class', '.className', '^className'])(
    'detects competing class property %s',
    (name) => {
      expect(analyze(`{ '${name}': 'active', class: 'card' }`)).toEqual({
        presence: 'present',
        evidence: {
          established: ['card'],
          possible: [],
          complete: true,
        },
        competingProperties: 'present',
      })
    },
  )

  it('distinguishes competing properties from class property presence', () => {
    expect(analyze("{ className: 'card' }")).toEqual({
      presence: 'absent',
      evidence: {
        established: [],
        possible: [],
        complete: true,
      },
      competingProperties: 'present',
    })
  })

  it.each([
    "{ class: 'card', class() {} }",
    "{ get class() { return 'card' } }",
    "{ class: 'card', get class() { return value } }",
    "{ class: 'card', ...{ class() {} } }",
  ])('preserves unresolved known class properties in %s', (source) => {
    expect(analyze(source)).toEqual({
      presence: 'present',
      evidence: {
        established: [],
        possible: [],
        complete: false,
      },
      competingProperties: 'absent',
    })
  })

  it('preserves class membership alongside unrelated methods', () => {
    expect(analyze("{ class: 'card', other() {} }")).toEqual({
      presence: 'present',
      evidence: {
        established: ['card'],
        possible: [],
        complete: true,
      },
      competingProperties: 'absent',
    })
  })

  it('preserves alternative expression membership', () => {
    expect(analyze("{ class: enabled ? 'card' : 'active' }")).toEqual({
      presence: 'present',
      evidence: {
        established: [],
        possible: ['card', 'active'],
        complete: true,
      },
      competingProperties: 'absent',
    })
  })

  it('preserves established membership alongside unresolved expressions', () => {
    expect(analyze("{ class: ['card', value] }")).toEqual({
      presence: 'present',
      evidence: {
        established: ['card'],
        possible: [],
        complete: false,
      },
      competingProperties: 'absent',
    })
  })

  it('supports normalized application of primitive class values', () => {
    expect(analyze('{ class: false }', 'normalized').evidence).toEqual({
      established: [],
      possible: [],
      complete: true,
    })
  })

  it('supports normalized application of padded class strings', () => {
    expect(analyze("{ class: '\\u00a0card\\u00a0' }", 'normalized').evidence).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })
})
