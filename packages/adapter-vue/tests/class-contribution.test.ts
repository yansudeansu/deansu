import { createClassEvidence } from '@deansu/adapter-utils'
import { describe, expect, it } from 'vitest'
import {
  combineClassContributions,
  invalidateClassContribution,
} from '../src/class-contribution.js'

describe('combineClassContributions', () => {
  it('establishes empty membership without contributions', () => {
    expect(combineClassContributions([])).toEqual({
      established: [],
      possible: [],
      complete: true,
    })
  })

  it('preserves a single contribution', () => {
    const evidence = createClassEvidence(['card'], ['active'], false)

    expect(combineClassContributions([evidence])).toEqual(evidence)
  })

  it('combines independently established membership', () => {
    expect(
      combineClassContributions([
        createClassEvidence(['card'], [], true),
        createClassEvidence(['active'], [], true),
      ]),
    ).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('combines possible membership without establishing it', () => {
    expect(
      combineClassContributions([
        createClassEvidence(['card'], ['active'], true),
        createClassEvidence(['base'], ['selected'], true),
      ]),
    ).toEqual({
      established: ['card', 'base'],
      possible: ['active', 'selected'],
      complete: true,
    })
  })

  it('deduplicates independently established membership', () => {
    expect(
      combineClassContributions([
        createClassEvidence(['card'], [], true),
        createClassEvidence(['card', 'active'], [], true),
      ]),
    ).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('prefers established membership over possible membership', () => {
    expect(
      combineClassContributions([
        createClassEvidence([], ['card', 'active'], true),
        createClassEvidence(['card'], [], true),
      ]),
    ).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: true,
    })
  })

  it('preserves established membership alongside incomplete contributions', () => {
    expect(
      combineClassContributions([
        createClassEvidence(['card'], [], true),
        createClassEvidence([], [], false),
        createClassEvidence(['active'], ['selected'], true),
      ]),
    ).toEqual({
      established: ['card', 'active'],
      possible: ['selected'],
      complete: false,
    })
  })

  it('preserves incomplete evidence without known names', () => {
    expect(
      combineClassContributions([
        createClassEvidence([], [], true),
        createClassEvidence([], [], false),
      ]),
    ).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('does not mutate the supplied contributions', () => {
    const evidence = Object.freeze({
      established: Object.freeze(['card']),
      possible: Object.freeze(['active']),
      complete: true,
    })

    expect(combineClassContributions([evidence])).toEqual(evidence)
  })
})

describe('invalidateClassContribution', () => {
  it('downgrades established membership to possible membership', () => {
    expect(invalidateClassContribution(createClassEvidence(['card'], ['active'], true))).toEqual({
      established: [],
      possible: ['card', 'active'],
      complete: false,
    })
  })

  it('invalidates established empty membership', () => {
    expect(invalidateClassContribution(createClassEvidence([], [], true))).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('preserves already incomplete possible membership', () => {
    const evidence = createClassEvidence([], ['card'], false)

    expect(invalidateClassContribution(evidence)).toEqual(evidence)
  })

  it('is idempotent', () => {
    const evidence = createClassEvidence(['card'], ['active'], true)
    const invalidated = invalidateClassContribution(evidence)

    expect(invalidateClassContribution(invalidated)).toEqual(invalidated)
  })

  it('allows later independently additive contributions to establish membership', () => {
    expect(
      combineClassContributions([
        invalidateClassContribution(createClassEvidence(['card'], [], true)),
        createClassEvidence(['active'], [], true),
      ]),
    ).toEqual({
      established: ['active'],
      possible: ['card'],
      complete: false,
    })
  })
})
