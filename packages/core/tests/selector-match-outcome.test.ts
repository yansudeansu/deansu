import { describe, expect, it } from 'vitest'
import type { ContextualSelectorMatch } from '../src/contextual-selector-outcome.js'
import type { SelectorMatch } from '../src/selector-match.js'
import {
  combineAlternativeMatches,
  combineRequiredMatches,
  negateSelectorMatch,
} from '../src/selector-match-outcome.js'

const outcomes = [
  'match',
  'no-match',
  'conditional',
  'uncertain',
  'unsupported',
] as const satisfies readonly ContextualSelectorMatch[]

const required: readonly (readonly ContextualSelectorMatch[])[] = [
  ['match', 'no-match', 'conditional', 'uncertain', 'unsupported'],
  ['no-match', 'no-match', 'no-match', 'no-match', 'no-match'],
  ['conditional', 'no-match', 'conditional', 'uncertain', 'unsupported'],
  ['uncertain', 'no-match', 'uncertain', 'uncertain', 'unsupported'],
  ['unsupported', 'no-match', 'unsupported', 'unsupported', 'unsupported'],
]

const alternatives: readonly (readonly ContextualSelectorMatch[])[] = [
  ['match', 'match', 'match', 'match', 'match'],
  ['match', 'no-match', 'conditional', 'uncertain', 'unsupported'],
  ['match', 'conditional', 'conditional', 'uncertain', 'unsupported'],
  ['match', 'uncertain', 'uncertain', 'uncertain', 'unsupported'],
  ['match', 'unsupported', 'unsupported', 'unsupported', 'unsupported'],
]

const cases = outcomes.flatMap((first, row) =>
  outcomes.map((second, column) => ({
    first,
    second,
    required: required[row]?.[column],
    alternative: alternatives[row]?.[column],
  })),
)

describe('selector matching outcomes', () => {
  it('preserves the existing document matching outcome type', () => {
    const required: SelectorMatch = combineRequiredMatches('match', 'conditional')
    const alternative: SelectorMatch = combineAlternativeMatches('no-match', 'conditional')
    const negated: SelectorMatch = negateSelectorMatch('conditional')

    expect(required).toBe('conditional')
    expect(alternative).toBe('conditional')
    expect(negated).toBe('conditional')
  })

  it.each(cases)(
    'combines required constraints: $first and $second',
    ({ first, second, required }) => {
      expect(combineRequiredMatches(first, second)).toBe(required)
    },
  )

  it.each(cases)('combines alternatives: $first or $second', ({ first, second, alternative }) => {
    expect(combineAlternativeMatches(first, second)).toBe(alternative)
  })

  it.each([
    ['match', 'no-match'],
    ['no-match', 'match'],
    ['conditional', 'conditional'],
    ['uncertain', 'uncertain'],
    ['unsupported', 'unsupported'],
  ] as const)('negates %s as %s', (input, expected) => {
    expect(negateSelectorMatch(input)).toBe(expected)
  })

  it.each(outcomes)('preserves %s after double negation', (outcome) => {
    expect(negateSelectorMatch(negateSelectorMatch(outcome))).toBe(outcome)
  })
})
