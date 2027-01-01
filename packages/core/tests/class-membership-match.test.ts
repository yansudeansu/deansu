import type { MarkupClassEvidence } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchClassMembership } from '../src/class-membership-match.js'

describe('matchClassMembership', () => {
  const cases = [
    {
      description: 'established membership with complete evidence',
      evidence: { established: ['card'], possible: [], complete: true },
      expected: 'match',
    },
    {
      description: 'established membership with incomplete evidence',
      evidence: { established: ['card'], possible: [], complete: false },
      expected: 'match',
    },
    {
      description: 'possible membership with complete evidence',
      evidence: { established: [], possible: ['card'], complete: true },
      expected: 'conditional',
    },
    {
      description: 'possible membership with incomplete evidence',
      evidence: { established: [], possible: ['card'], complete: false },
      expected: 'conditional',
    },
    {
      description: 'absent membership with complete evidence',
      evidence: { established: ['panel'], possible: ['active'], complete: true },
      expected: 'no-match',
    },
    {
      description: 'absent membership with incomplete evidence',
      evidence: { established: ['panel'], possible: ['active'], complete: false },
      expected: 'uncertain',
    },
    {
      description: 'empty complete evidence',
      evidence: { established: [], possible: [], complete: true },
      expected: 'no-match',
    },
    {
      description: 'empty incomplete evidence',
      evidence: { established: [], possible: [], complete: false },
      expected: 'uncertain',
    },
    {
      description: 'unavailable membership evidence',
      evidence: undefined,
      expected: 'uncertain',
    },
    {
      description: 'case-sensitive established membership',
      evidence: { established: ['Card'], possible: [], complete: true },
      expected: 'no-match',
    },
    {
      description: 'case-sensitive possible membership',
      evidence: { established: [], possible: ['Card'], complete: true },
      expected: 'no-match',
    },
    {
      description: 'exact token membership',
      evidence: { established: ['card-active'], possible: [], complete: true },
      expected: 'no-match',
    },
  ] as const

  it.each(cases)('$description', ({ evidence, expected }) => {
    expect(matchClassMembership('card', evidence)).toBe(expected)
  })

  it('does not modify the supplied evidence', () => {
    const evidence: MarkupClassEvidence = Object.freeze({
      established: Object.freeze(['card']),
      possible: Object.freeze(['active']),
      complete: false,
    })

    expect(matchClassMembership('card', evidence)).toBe('match')
    expect(matchClassMembership('active', evidence)).toBe('conditional')
    expect(matchClassMembership('hidden', evidence)).toBe('uncertain')

    expect(evidence).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: false,
    })
  })
})
