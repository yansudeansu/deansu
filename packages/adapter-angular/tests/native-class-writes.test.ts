import { describe, expect, it } from 'vitest'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ClassContribution, ClassOperation } from '../src/class-contribution.js'
import { resolveNativeToggleWrites } from '../src/native-class-writes.js'

function baseline(
  established: string[] = [],
  possible: string[] = [],
  complete = true,
): MarkupClassEvidence {
  return { established, possible, complete }
}

function toggle(name: string, operations: ClassOperation[], complete = true): ClassContribution {
  return {
    operations: new Map([[name, operations]]),
    complete,
  }
}

describe('Native class toggle writes', () => {
  it.each([
    [['enable'], ['enable'], ['enable']],
    [['disable'], ['disable'], ['disable']],
    [['defer'], ['enable'], ['disable']],
    [['enable', 'defer'], ['enable'], ['enable', 'disable']],
    [['disable', 'defer'], ['disable', 'enable'], ['disable']],
    [
      ['enable', 'disable', 'defer'],
      ['enable', 'disable'],
      ['enable', 'disable'],
    ],
  ] satisfies [ClassOperation[], ClassOperation[], ClassOperation[]][])(
    'resolves %j with and without static fallback',
    (operations, present, absent) => {
      const toggles = [toggle('card', operations)]

      expect(resolveNativeToggleWrites(baseline(['card']), toggles)).toEqual({
        operations: new Map([['card', present]]),
        complete: true,
      })

      expect(resolveNativeToggleWrites(baseline(), toggles)).toEqual({
        operations: new Map([['card', absent]]),
        complete: true,
      })
    },
  )

  it('does not turn static membership into a native toggle write', () => {
    expect(resolveNativeToggleWrites(baseline(['card']), [])).toEqual({
      operations: new Map(),
      complete: true,
    })
  })

  it('preserves independent toggle writes', () => {
    expect(
      resolveNativeToggleWrites(baseline(['card']), [
        toggle('card', ['defer']),
        toggle('active', ['enable']),
        toggle('hidden', ['disable']),
      ]),
    ).toEqual({
      operations: new Map([
        ['card', ['enable']],
        ['active', ['enable']],
        ['hidden', ['disable']],
      ]),
      complete: true,
    })
  })

  it('preserves uncertainty in possible static fallback', () => {
    expect(resolveNativeToggleWrites(baseline([], ['card']), [toggle('card', ['defer'])])).toEqual({
      operations: new Map([['card', ['enable', 'disable']]]),
      complete: true,
    })
  })

  it('preserves uncertainty in incomplete static fallback', () => {
    expect(resolveNativeToggleWrites(baseline([], [], false), [toggle('card', ['defer'])])).toEqual(
      {
        operations: new Map([['card', ['enable', 'disable']]]),
        complete: true,
      },
    )
  })

  it('preserves explicit writes independently of static uncertainty', () => {
    expect(
      resolveNativeToggleWrites(baseline([], [], false), [
        toggle('card', ['enable']),
        toggle('active', ['disable']),
      ]),
    ).toEqual({
      operations: new Map([
        ['card', ['enable']],
        ['active', ['disable']],
      ]),
      complete: true,
    })
  })

  it('preserves incomplete toggle coverage', () => {
    expect(resolveNativeToggleWrites(baseline(), [toggle('card', ['enable'], false)])).toEqual({
      operations: new Map([['card', ['enable']]]),
      complete: false,
    })
  })

  it('preserves uncertainty for duplicate toggle names', () => {
    const result = resolveNativeToggleWrites(baseline(), [
      toggle('card', ['enable']),
      toggle('card', ['disable']),
    ])

    expect(new Set(result.operations.get('card'))).toEqual(new Set(['enable', 'disable']))
    expect(result.complete).toBe(false)
  })

  it('does not mutate the input evidence or operations', () => {
    const staticEvidence = baseline(['card'])
    const binding = toggle('card', ['defer'])

    resolveNativeToggleWrites(staticEvidence, [binding])

    expect(staticEvidence).toEqual(baseline(['card']))
    expect(binding.operations.get('card')).toEqual(['defer'])
  })
})
