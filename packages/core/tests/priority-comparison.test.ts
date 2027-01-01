import type { SelectorSpecificity } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  compareDeclarationPriority,
  getDeclarationPriorityReason,
  type ComparableDeclarationPriority,
} from '../src/priority-comparison.js'

function candidate(
  important: boolean,
  specificity: SelectorSpecificity,
): ComparableDeclarationPriority {
  return { declaration: { important }, specificity }
}

describe('shared declaration priority comparison', () => {
  function inlineCandidate(important: boolean): ComparableDeclarationPriority {
    return { declaration: { important }, inline: true }
  }

  it.each([false, true])(
    'compares inline precedence before selector specificity (%s)',
    (important) => {
      const inline = inlineCandidate(important)
      const stylesheet = candidate(important, [100, 100, 100])

      expect(compareDeclarationPriority(inline, stylesheet)).toBeGreaterThan(0)
      expect(compareDeclarationPriority(stylesheet, inline)).toBeLessThan(0)
      expect(getDeclarationPriorityReason(inline, stylesheet)).toBe('inline-precedence')
      expect(getDeclarationPriorityReason(stylesheet, inline)).toBe('inline-precedence')
    },
  )

  it('compares importance before inline precedence', () => {
    const inline = inlineCandidate(false)
    const stylesheet = candidate(true, [0, 0, 0])

    expect(compareDeclarationPriority(stylesheet, inline)).toBeGreaterThan(0)
    expect(compareDeclarationPriority(inline, stylesheet)).toBeLessThan(0)
    expect(getDeclarationPriorityReason(stylesheet, inline)).toBe('importance')
  })

  it('compares importance between inline declarations', () => {
    const important = inlineCandidate(true)
    const normal = inlineCandidate(false)

    expect(compareDeclarationPriority(important, normal)).toBeGreaterThan(0)
    expect(getDeclarationPriorityReason(important, normal)).toBe('importance')
  })

  it.each([false, true])(
    'leaves equally important inline declarations to source order (%s)',
    (important) => {
      const first = inlineCandidate(important)
      const second = inlineCandidate(important)

      expect(compareDeclarationPriority(first, second)).toBe(0)
      expect(getDeclarationPriorityReason(first, second)).toBe('source-order')
    },
  )

  it('compares importance before specificity', () => {
    const first = candidate(true, [0, 0, 1])
    const second = candidate(false, [10, 0, 0])

    expect(compareDeclarationPriority(first, second)).toBeGreaterThan(0)
    expect(compareDeclarationPriority(second, first)).toBeLessThan(0)
    expect(getDeclarationPriorityReason(first, second)).toBe('importance')
  })

  it.each([
    [
      [1, 0, 0],
      [0, 100, 100],
    ],
    [
      [0, 1, 0],
      [0, 0, 100],
    ],
    [
      [0, 0, 2],
      [0, 0, 1],
    ],
  ] as const)('compares specificity lexicographically: %j and %j', (a, b) => {
    const first = candidate(false, a)
    const second = candidate(false, b)

    expect(compareDeclarationPriority(first, second)).toBeGreaterThan(0)
    expect(compareDeclarationPriority(second, first)).toBeLessThan(0)
    expect(getDeclarationPriorityReason(first, second)).toBe('specificity')
  })

  it.each([false, true])('leaves equal priority to source order (%s)', (important) => {
    const first = candidate(important, [0, 1, 1])
    const second = candidate(important, [0, 1, 1])

    expect(compareDeclarationPriority(first, second)).toBe(0)
    expect(getDeclarationPriorityReason(first, second)).toBe('source-order')
  })
})
