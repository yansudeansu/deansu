import type { SelectorSpecificity } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  compareConditionalCandidatePriority,
  type ConditionalPriorityReason,
} from '../src/conditional-priority.js'

function candidate(important: boolean, specificity: SelectorSpecificity) {
  return {
    declaration: { important },
    specificity,
  }
}

const normal = candidate(false, [0, 1, 0])
const important = candidate(true, [0, 1, 0])
const stronger = candidate(false, [1, 0, 0])
const weaker = candidate(false, [0, 0, 1])

function expectComparison(
  leading: Parameters<typeof compareConditionalCandidatePriority>[0],
  conditional: Parameters<typeof compareConditionalCandidatePriority>[1],
  sourceOrder: number | undefined,
  couldOverride: boolean,
  reason: ConditionalPriorityReason,
): void {
  expect(compareConditionalCandidatePriority(leading, conditional, sourceOrder)).toEqual({
    couldOverride,
    reason,
  })
}

describe('Conditional declaration priority', () => {
  const inline = {
    declaration: { important: false },
    inline: true,
  } as const

  const importantInline = {
    declaration: { important: true },
    inline: true,
  } as const

  it('excludes equally important stylesheet competitors against inline styles', () => {
    expectComparison(inline, stronger, 1, false, 'inline-precedence')
    expectComparison(importantInline, important, 1, false, 'inline-precedence')
  })

  it('preserves equally important inline competitors against stylesheet styles', () => {
    expectComparison(stronger, inline, -1, true, 'inline-precedence')
    expectComparison(important, importantInline, -1, true, 'inline-precedence')
  })

  it('compares importance before inline precedence', () => {
    expectComparison(inline, important, -1, true, 'importance')
    expectComparison(important, inline, 1, false, 'importance')
  })

  it('preserves source-order evidence between inline declarations', () => {
    expectComparison(inline, inline, 1, true, 'source-order')
    expectComparison(inline, inline, -1, false, 'source-order')
    expectComparison(inline, inline, 0, false, 'source-order')
    expectComparison(inline, inline, undefined, true, 'unresolved-source-order')
  })

  it('recognizes inline precedence despite unresolved selector specificity', () => {
    expectComparison(
      inline,
      {
        declaration: { important: false },
        specificity: undefined,
      },
      undefined,
      false,
      'inline-precedence',
    )
  })

  it('excludes normal competitors against important declarations', () => {
    expectComparison(important, stronger, 1, false, 'importance')
  })

  it('preserves important conditional competitors', () => {
    expectComparison(normal, important, -1, true, 'importance')
  })

  it('preserves higher-specificity conditional competitors', () => {
    expectComparison(normal, stronger, -1, true, 'specificity')
  })

  it('excludes lower-specificity conditional competitors', () => {
    expectComparison(normal, weaker, 1, false, 'specificity')
  })

  it('preserves later equally specific competitors', () => {
    expectComparison(normal, normal, 1, true, 'source-order')
  })

  it('excludes earlier equally specific competitors', () => {
    expectComparison(normal, normal, -1, false, 'source-order')
  })

  it('preserves uncertainty when source order is unavailable', () => {
    expectComparison(normal, normal, undefined, true, 'unresolved-source-order')
  })

  it('does not treat the same priority position as an override', () => {
    expectComparison(normal, normal, 0, false, 'source-order')
  })

  it('preserves competitors with unresolved specificity', () => {
    expectComparison(
      normal,
      { declaration: { important: false }, specificity: undefined },
      -1,
      true,
      'unresolved-specificity',
    )
  })

  it('recognizes decisive importance despite unresolved specificity', () => {
    expectComparison(
      important,
      { declaration: { important: false }, specificity: undefined },
      undefined,
      false,
      'importance',
    )
  })

  it('recognizes decisive specificity despite unresolved source order', () => {
    expectComparison(normal, weaker, undefined, false, 'specificity')
  })
})
