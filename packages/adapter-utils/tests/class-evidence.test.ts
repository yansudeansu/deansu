import { describe, expect, it } from 'vitest'
import { createClassEvidence, mergeAlternativeClassEvidence } from '../src/class-evidence.js'

describe('createClassEvidence', () => {
  it('preserves established and possible membership', () => {
    expect(createClassEvidence(['card'], ['active'], true)).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: true,
    })
  })

  it('deduplicates class names in contribution order', () => {
    expect(createClassEvidence(['card', 'primary', 'card'], ['active', 'active'], true)).toEqual({
      established: ['card', 'primary'],
      possible: ['active'],
      complete: true,
    })
  })

  it('removes established names from possible membership', () => {
    expect(createClassEvidence(['card'], ['active', 'card'], true)).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: true,
    })
  })

  it('preserves case-sensitive class names', () => {
    expect(createClassEvidence(['Card'], ['card'], true)).toEqual({
      established: ['Card'],
      possible: ['card'],
      complete: true,
    })
  })

  it('normalizes CSS whitespace-separated contributions', () => {
    expect(createClassEvidence([' card\tprimary\nlarge '], ['active\r\fselected'], true)).toEqual({
      established: ['card', 'primary', 'large'],
      possible: ['active', 'selected'],
      complete: true,
    })
  })

  it('does not split non-CSS whitespace', () => {
    expect(createClassEvidence(['card\u00a0primary'], [], true)).toEqual({
      established: ['card\u00a0primary'],
      possible: [],
      complete: true,
    })
  })

  it('ignores empty and whitespace-only contributions', () => {
    expect(createClassEvidence(['', ' \t'], ['\n\r\f'], true)).toEqual({
      established: [],
      possible: [],
      complete: true,
    })
  })

  it('preserves known membership when evidence is incomplete', () => {
    expect(createClassEvidence(['card'], ['active'], false)).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: false,
    })
  })

  it.each([true, false])(
    'preserves explicitly supplied completeness %s for empty contributions',
    (complete) => {
      expect(createClassEvidence([], [], complete)).toEqual({
        established: [],
        possible: [],
        complete,
      })
    },
  )

  it('does not modify the supplied contributions', () => {
    const established = Object.freeze(['card', 'card'])
    const possible = Object.freeze(['card', 'active'])

    createClassEvidence(established, possible, false)

    expect(established).toEqual(['card', 'card'])
    expect(possible).toEqual(['card', 'active'])
  })
})

describe('mergeAlternativeClassEvidence', () => {
  it('establishes membership shared by every alternative', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['card', 'active'], [], true),
        createClassEvidence(['card', 'inactive'], [], true),
      ]),
    ).toEqual({
      established: ['card'],
      possible: ['active', 'inactive'],
      complete: true,
    })
  })

  it('retains disjoint classes as possible', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['active'], [], true),
        createClassEvidence(['inactive'], [], true),
      ]),
    ).toEqual({
      established: [],
      possible: ['active', 'inactive'],
      complete: true,
    })
  })

  it('accounts for an empty alternative', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['card'], [], true),
        createClassEvidence([], [], true),
      ]),
    ).toEqual({
      established: [],
      possible: ['card'],
      complete: true,
    })
  })

  it('preserves uncertainty from an unknown alternative', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['card'], [], true),
        createClassEvidence([], [], false),
      ]),
    ).toEqual({
      established: [],
      possible: ['card'],
      complete: false,
    })
  })

  it('retains established membership despite unrelated uncertainty', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['card'], ['active'], false),
        createClassEvidence(['card'], ['inactive'], true),
      ]),
    ).toEqual({
      established: ['card'],
      possible: ['active', 'inactive'],
      complete: false,
    })
  })

  it('does not promote merely possible membership', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['card'], [], true),
        createClassEvidence([], ['card'], true),
      ]),
    ).toEqual({
      established: [],
      possible: ['card'],
      complete: true,
    })
  })

  it('requires established membership in more than two alternatives', () => {
    expect(
      mergeAlternativeClassEvidence([
        createClassEvidence(['card', 'active'], [], true),
        createClassEvidence(['card', 'active'], [], true),
        createClassEvidence(['card'], [], true),
      ]),
    ).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: true,
    })
  })

  it('preserves a single alternative', () => {
    const evidence = createClassEvidence(['card'], ['active'], false)

    expect(mergeAlternativeClassEvidence([evidence])).toEqual(evidence)
  })

  it('does not establish completeness without alternatives', () => {
    expect(mergeAlternativeClassEvidence([])).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })
})
