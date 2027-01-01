import { describe, expect, it } from 'vitest'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ClassContribution, ClassOperation } from '../src/class-contribution.js'
import { resolveCombinedClassEvidence } from '../src/combined-class-evidence.js'

type Entry = [string, ClassOperation[]]

function baseline(
  established: string[] = [],
  possible: string[] = [],
  complete = true,
): MarkupClassEvidence {
  return { established, possible, complete }
}

function contribution(entries: Entry[] = [], complete = true): ClassContribution {
  return { operations: new Map(entries), complete }
}

function resolve(initial: string[], directive: Entry[] = [], native: Entry[] = []) {
  return resolveCombinedClassEvidence(
    baseline(initial),
    contribution(directive),
    contribution(native),
  )
}

describe('Combined Angular class membership', () => {
  it('preserves authored classes without competing writes', () => {
    expect(resolve(['card'])).toEqual(baseline(['card']))
  })

  it('preserves independent directive and native membership', () => {
    expect(resolve(['card'], [['active', ['enable']]], [['selected', ['enable']]])).toEqual(
      baseline(['card', 'active', 'selected']),
    )
  })

  it('allows directive removal of authored membership', () => {
    expect(resolve(['card'], [['card', ['disable']]])).toEqual(baseline())
  })

  it('allows native removal of authored membership', () => {
    expect(resolve(['card'], [], [['card', ['disable']]])).toEqual(baseline())
  })

  it('establishes consistently enabled competing writes', () => {
    expect(resolve([], [['card', ['enable']]], [['card', ['enable']]])).toEqual(baseline(['card']))
  })

  it('establishes absence for consistently disabled writes', () => {
    expect(resolve(['card'], [['card', ['disable']]], [['card', ['disable']]])).toEqual(baseline())
  })

  it.each([
    ['enable', 'disable'],
    ['disable', 'enable'],
  ] satisfies [ClassOperation, ClassOperation][])(
    'preserves conflicting directive %s and native %s writes',
    (directive, native) => {
      expect(resolve([], [['card', [directive]]], [['card', [native]]])).toEqual(
        baseline([], ['card']),
      )
    },
  )

  it('preserves conditional directive membership', () => {
    expect(resolve([], [['card', ['enable', 'defer']]])).toEqual(baseline([], ['card']))
  })

  it('accounts for removal when a directive key disappears', () => {
    expect(resolve(['card'], [['card', ['enable', 'defer']]])).toEqual(baseline([], ['card']))
  })

  it('preserves authored membership when directive keys only defer', () => {
    expect(resolve(['card'], [['card', ['defer']]])).toEqual(baseline(['card']))
  })

  it('preserves conditional removal of authored membership', () => {
    expect(resolve(['card'], [['card', ['disable', 'defer']]])).toEqual(baseline([], ['card']))
  })

  it('does not establish membership from conditional removal alone', () => {
    expect(resolve([], [['card', ['disable', 'defer']]])).toEqual(baseline())
  })

  it('preserves uncertainty from conditional native writes', () => {
    expect(resolve([], [['card', ['enable']]], [['card', ['enable', 'disable']]])).toEqual(
      baseline([], ['card']),
    )
  })

  it('preserves overlapping directive keys independently of native writes', () => {
    expect(
      resolve(
        [],
        [
          ['card', ['enable']],
          ['card active', ['disable']],
        ],
        [['selected', ['enable']]],
      ),
    ).toEqual(baseline(['selected'], ['card']))
  })

  it('preserves possible initial membership without writes', () => {
    expect(
      resolveCombinedClassEvidence(baseline([], ['card']), contribution(), contribution()),
    ).toEqual(baseline([], ['card']))
  })

  it('allows an explicit removal of possible initial membership', () => {
    expect(
      resolveCombinedClassEvidence(
        baseline([], ['card']),
        contribution([['card', ['disable']]]),
        contribution(),
      ),
    ).toEqual(baseline())
  })

  it('preserves uncertainty from incomplete directive coverage', () => {
    expect(
      resolveCombinedClassEvidence(
        baseline(['card']),
        contribution([], false),
        contribution([['active', ['enable']]]),
      ),
    ).toEqual(baseline([], ['card', 'active'], false))
  })

  it('preserves uncertainty from incomplete native coverage', () => {
    expect(
      resolveCombinedClassEvidence(
        baseline(),
        contribution([['card', ['enable']]]),
        contribution([], false),
      ),
    ).toEqual(baseline([], ['card'], false))
  })

  it('preserves incompleteness without known candidate names', () => {
    expect(
      resolveCombinedClassEvidence(baseline(), contribution([], false), contribution()),
    ).toEqual(baseline([], [], false))
  })

  it('does not mutate the input evidence or contributions', () => {
    const initial = baseline(['card'])
    const directive = contribution([['card', ['disable']]])
    const native = contribution([['card', ['enable']]])

    resolveCombinedClassEvidence(initial, directive, native)

    expect(initial).toEqual(baseline(['card']))
    expect(directive.operations.get('card')).toEqual(['disable'])
    expect(native.operations.get('card')).toEqual(['enable'])
  })
})
