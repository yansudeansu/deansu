import { describe, expect, it } from 'vitest'
import type { ContextualApplicabilityOutcome } from '../src/contextual-applicability.js'
import {
  evaluateContextualConflictOutcome,
  type ContextualConflictOutcome,
} from '../src/contextual-conflict-outcome.js'

const outcomes: readonly ContextualApplicabilityOutcome[] = [
  'match',
  'no-match',
  'conditional',
  'uncertain',
  'unsupported',
  'outside-scope',
  'inactive',
]

const expected: readonly (readonly ContextualConflictOutcome[])[] = [
  ['established', 'excluded', 'conditional', 'uncertain', 'unsupported', 'excluded', 'excluded'],
  ['excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'excluded'],
  ['conditional', 'excluded', 'conditional', 'uncertain', 'unsupported', 'excluded', 'excluded'],
  ['uncertain', 'excluded', 'uncertain', 'uncertain', 'unsupported', 'excluded', 'excluded'],
  ['unsupported', 'excluded', 'unsupported', 'unsupported', 'unsupported', 'excluded', 'excluded'],
  ['excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'excluded'],
  ['excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'excluded', 'excluded'],
]

describe('Contextual conflict outcomes', () => {
  outcomes.forEach((first, firstIndex) => {
    outcomes.forEach((second, secondIndex) => {
      it(`evaluates ${first} and ${second} applicability`, () => {
        expect(evaluateContextualConflictOutcome(first, second)).toBe(
          expected[firstIndex]?.[secondIndex],
        )
      })
    })
  })

  it('does not depend on declaration comparison order', () => {
    for (const first of outcomes) {
      for (const second of outcomes) {
        expect(evaluateContextualConflictOutcome(first, second)).toBe(
          evaluateContextualConflictOutcome(second, first),
        )
      }
    }
  })
})
