import { parseExpression } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { analyzeClassStringEvidence } from '../src/class-string-evidence.js'
import type { VueExpression } from '../src/expression.js'

function analyze(source: string) {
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

  return analyzeClassStringEvidence(expression.ast, expression)
}

describe('analyzeClassStringEvidence', () => {
  it.each([
    { source: "''", established: [] },
    { source: "'card active'", established: ['card', 'active'] },
    { source: "'\\u00a0card\\u00a0'", established: ['card'] },
    { source: "'card\\u00a0active'", established: ['card\u00a0active'] },
    { source: "'card-' + 'active'", established: ['card-active'] },
    { source: "`card ${'active'}`", established: ['card', 'active'] },
    { source: "'card' as string", established: ['card'] },
  ])('establishes complete membership for $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([
    { source: "'card ' + value", established: ['card'] },
    { source: "value + ' active'", established: ['active'] },
    { source: '`card ${value} active`', established: ['card', 'active'] },
    { source: '`card-${value} active`', established: ['active'] },
    { source: '`card-${value}`', established: [] },
    { source: 'value', established: [] },
    { source: '1 + 2', established: [] },
  ])('preserves incomplete membership for $source', ({ source, established }) => {
    expect(analyze(source)).toEqual({
      established,
      possible: [],
      complete: false,
    })
  })

  it('preserves uncertainty around JavaScript whitespace at token edges', () => {
    expect(analyze("'\\u00a0card ' + value")).toEqual({
      established: [],
      possible: ['\u00a0card', 'card'],
      complete: false,
    })
  })

  it('preserves internal non-CSS whitespace', () => {
    expect(analyze("'card\\u00a0active ' + value")).toEqual({
      established: ['card\u00a0active'],
      possible: [],
      complete: false,
    })
  })
})
