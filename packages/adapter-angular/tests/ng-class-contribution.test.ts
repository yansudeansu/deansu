import { describe, expect, it } from 'vitest'
import {
  createNgClassStringContribution,
  type ClassContribution,
  type ClassOperation,
  type RawClassContribution,
} from '../src/class-contribution.js'
import { resolveCombinedClassEvidence } from '../src/combined-class-evidence.js'
import { indexNgClassTokens, resolveNgClassRawKeys } from '../src/ng-class-contribution.js'

type Entry = [string, ClassOperation[]]

function contribution(entries: Entry[], complete = true): ClassContribution {
  return {
    operations: new Map(entries),
    complete,
    rawKeys: {
      operations: new Map(entries),
      complete,
    },
  }
}

describe('NgClass raw-key precedence', () => {
  it.each([
    [['enable'], ['enable'], ['enable']],
    [['enable'], ['disable'], ['disable']],
    [['enable'], ['defer'], ['enable']],
    [['enable'], ['disable', 'defer'], ['disable', 'enable']],
    [['enable'], ['enable', 'defer'], ['enable']],
    [['enable'], ['enable', 'disable'], ['enable', 'disable']],
  ] satisfies [ClassOperation[], ClassOperation[], ClassOperation[]][])(
    'resolves identical raw keys: %j and %j',
    (initial, directive, expected) => {
      const result = resolveNgClassRawKeys(
        contribution([['card', initial]]),
        contribution([['card', directive]]),
      )

      expect(result.operations.get('card')).toEqual(expected)
      expect(result.complete).toBe(true)
    },
  )

  it('preserves independent raw keys', () => {
    const result = resolveNgClassRawKeys(
      createNgClassStringContribution('card'),
      createNgClassStringContribution('active'),
    )

    expect(result.operations).toEqual(
      new Map([
        ['card', ['enable']],
        ['active', ['enable']],
      ]),
    )
    expect(result.complete).toBe(true)
  })

  it('preserves distinct overlapping raw keys', () => {
    const result = resolveNgClassRawKeys(
      createNgClassStringContribution('card'),
      contribution([['card active', ['disable']]]),
    )

    expect(result.operations).toEqual(
      new Map([
        ['card', ['enable']],
        ['card active', ['disable']],
      ]),
    )
  })

  it('does not normalize whitespace before raw-key resolution', () => {
    const result = resolveNgClassRawKeys(
      createNgClassStringContribution('card'),
      contribution([[' card ', ['disable']]]),
    )

    expect(result.operations).toEqual(
      new Map([
        ['card', ['enable']],
        [' card ', ['disable']],
      ]),
    )
  })

  it('uses raw keys instead of normalized operations', () => {
    const directive: ClassContribution = {
      operations: new Map([
        ['card', ['disable']],
        ['active', ['disable']],
      ]),
      complete: true,
      rawKeys: {
        operations: new Map([['card active', ['disable']]]),
        complete: true,
      },
    }

    const result = resolveNgClassRawKeys(createNgClassStringContribution('card'), directive)

    expect(result.operations).toEqual(
      new Map([
        ['card', ['enable']],
        ['card active', ['disable']],
      ]),
    )
  })

  it('preserves uncertainty from incomplete directive keys', () => {
    const result = resolveNgClassRawKeys(
      createNgClassStringContribution('card'),
      contribution([], false),
    )

    expect(result.operations.get('card')).toEqual(['enable', 'disable'])
    expect(result.complete).toBe(false)
  })

  it('preserves explicit directive operations over incomplete initial keys', () => {
    const result = resolveNgClassRawKeys(
      contribution([], false),
      contribution([['card', ['disable']]]),
    )

    expect(result.operations.get('card')).toEqual(['disable'])
    expect(result.complete).toBe(false)
  })

  it('does not assume normalized operations are raw keys', () => {
    const result = resolveNgClassRawKeys(createNgClassStringContribution('card'), {
      operations: new Map([['card', ['disable']]]),
      complete: true,
    })

    expect(result.operations.get('card')).toEqual(['enable', 'disable'])
    expect(result.complete).toBe(false)
  })

  it('does not establish completeness when both raw representations are missing', () => {
    const unknown: ClassContribution = {
      operations: new Map(),
      complete: true,
    }

    expect(resolveNgClassRawKeys(unknown, unknown)).toEqual({
      operations: new Map(),
      complete: false,
    })
  })

  it('preserves empty complete contributions', () => {
    expect(
      resolveNgClassRawKeys(
        createNgClassStringContribution(''),
        createNgClassStringContribution(''),
      ),
    ).toEqual({
      operations: new Map(),
      complete: true,
    })
  })

  it('does not mutate either input', () => {
    const initial = createNgClassStringContribution('card')
    const directive = contribution([['card', ['disable']]])

    resolveNgClassRawKeys(initial, directive)

    expect(initial.rawKeys?.operations.get('card')).toEqual(['enable'])
    expect(directive.rawKeys?.operations.get('card')).toEqual(['disable'])
  })
})

describe('NgClass token indexing', () => {
  function index(entries: Entry[], complete = true) {
    return indexNgClassTokens({
      operations: new Map(entries),
      complete,
    })
  }

  it('indexes independent raw keys', () => {
    expect(
      index([
        ['card', ['enable']],
        ['active', ['disable']],
      ]),
    ).toEqual(
      new Map([
        ['card', [{ rawKey: 'card', operations: ['enable'] }]],
        ['active', [{ rawKey: 'active', operations: ['disable'] }]],
      ]),
    )
  })

  it('preserves multiple keys affecting the same token', () => {
    const result = index([
      ['card', ['enable']],
      ['card active', ['disable']],
    ])

    expect(result.get('card')).toEqual([
      { rawKey: 'card', operations: ['enable'] },
      { rawKey: 'card active', operations: ['disable'] },
    ])

    expect(result.get('active')).toEqual([{ rawKey: 'card active', operations: ['disable'] }])
  })

  it.each([
    'card active',
    ' card active ',
    'card\tactive',
    'card\nactive',
    'card\r\nactive',
    'card\factive',
    'card\u000bactive',
    'card\u00a0active',
    'card\u2003active',
  ])('splits directive whitespace while preserving raw key %j', (rawKey) => {
    const result = index([[rawKey, ['enable']]])

    expect([...result.keys()]).toEqual(['card', 'active'])

    for (const name of ['card', 'active']) {
      expect(result.get(name)).toEqual([{ rawKey, operations: ['enable'] }])
    }
  })

  it('deduplicates repeated tokens within one raw key', () => {
    expect(index([['card card card', ['enable']]]).get('card')).toEqual([
      { rawKey: 'card card card', operations: ['enable'] },
    ])
  })

  it('does not merge distinct whitespace variants', () => {
    expect(
      index([
        ['card', ['enable']],
        [' card ', ['disable']],
      ]).get('card'),
    ).toEqual([
      { rawKey: 'card', operations: ['enable'] },
      { rawKey: ' card ', operations: ['disable'] },
    ])
  })

  it.each(['', ' ', '\t\n', '\u00a0'])('ignores empty token sequences: %j', (rawKey) => {
    expect(index([[rawKey, ['enable']]])).toEqual(new Map())
  })

  it('preserves alternative operations', () => {
    expect(index([['card active', ['enable', 'disable', 'defer']]]).get('card')).toEqual([
      {
        rawKey: 'card active',
        operations: ['enable', 'disable', 'defer'],
      },
    ])
  })

  it('preserves known keys from incomplete contributions', () => {
    expect(index([['card', ['enable']]], false).get('card')).toEqual([
      { rawKey: 'card', operations: ['enable'] },
    ])
  })

  it('returns an empty index for an empty contribution', () => {
    expect(index([])).toEqual(new Map())
  })

  it('does not mutate the input contribution', () => {
    const input = contribution([['card card active', ['enable']]])
    const rawKeys = input.rawKeys

    if (rawKeys === undefined) {
      throw new Error('Expected raw-key contribution')
    }

    indexNgClassTokens(rawKeys)

    expect(rawKeys.operations).toEqual(new Map([['card card active', ['enable']]]))
  })
})

describe('NgClass directive-only token membership', () => {
  function resolveDirectiveMembership(rawKeys: RawClassContribution) {
    return resolveCombinedClassEvidence(
      { established: [], possible: [], complete: true },
      rawKeys,
      { operations: new Map(), complete: true },
    )
  }

  function resolve(entries: Entry[], complete = true) {
    return resolveDirectiveMembership({
      operations: new Map(entries),
      complete,
    })
  }

  it.each([
    [['enable'], ['card'], []],
    [['disable'], [], []],
    [['defer'], [], []],
    [['enable', 'disable'], [], ['card']],
    [['enable', 'defer'], [], ['card']],
    [['disable', 'defer'], [], []],
    [['enable', 'disable', 'defer'], [], ['card']],
  ] satisfies [ClassOperation[], string[], string[]][])(
    'resolves a single raw key with operations %j',
    (operations, established, possible) => {
      expect(resolve([['card', operations]])).toEqual({
        established,
        possible,
        complete: true,
      })
    },
  )

  it('establishes independent enabled tokens', () => {
    expect(
      resolve([
        ['card', ['enable']],
        ['active', ['enable']],
      ]),
    ).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('establishes consistently enabled overlapping keys', () => {
    expect(
      resolve([
        ['card', ['enable']],
        ['card active', ['enable']],
      ]),
    ).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('preserves uncertainty for conflicting overlapping keys', () => {
    expect(
      resolve([
        ['card', ['enable']],
        ['card active', ['disable']],
      ]),
    ).toEqual({
      established: [],
      possible: ['card'],
      complete: true,
    })
  })

  it('preserves uncertainty when an overlapping key may disappear', () => {
    expect(
      resolve([
        ['card', ['enable']],
        ['card active', ['enable', 'defer']],
      ]),
    ).toEqual({
      established: [],
      possible: ['card', 'active'],
      complete: true,
    })
  })

  it('preserves uncertainty when an overlapping key may be disabled', () => {
    expect(
      resolve([
        ['card', ['enable']],
        ['card active', ['enable', 'disable']],
      ]),
    ).toEqual({
      established: [],
      possible: ['card', 'active'],
      complete: true,
    })
  })

  it('establishes unaffected tokens independently of overlapping keys', () => {
    expect(
      resolve([
        ['card', ['enable']],
        ['card active', ['disable']],
        ['selected', ['enable']],
      ]),
    ).toEqual({
      established: ['selected'],
      possible: ['card'],
      complete: true,
    })
  })

  it('does not establish membership from disabled overlapping keys', () => {
    expect(
      resolve([
        ['card', ['disable']],
        ['card active', ['disable']],
      ]),
    ).toEqual({
      established: [],
      possible: [],
      complete: true,
    })
  })

  it('preserves uncertainty across distinct whitespace variants', () => {
    expect(
      resolve([
        ['card', ['enable']],
        [' card ', ['disable']],
      ]),
    ).toEqual({
      established: [],
      possible: ['card'],
      complete: true,
    })
  })

  it('does not treat repeated tokens within one key as overlap', () => {
    expect(resolve([['card card', ['enable']]])).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })

  it('uses directive whitespace semantics', () => {
    expect(resolve([['card\u00a0active', ['enable']]])).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('downgrades enabled tokens when unknown raw keys may overlap', () => {
    expect(
      resolve(
        [
          ['card', ['enable']],
          ['active', ['enable']],
        ],
        false,
      ),
    ).toEqual({
      established: [],
      possible: ['card', 'active'],
      complete: false,
    })
  })

  it('preserves disabled candidates when unknown keys may enable them', () => {
    expect(resolve([['card', ['disable']]], false)).toEqual({
      established: [],
      possible: ['card'],
      complete: false,
    })
  })

  it.each([true, false])('preserves completeness for empty contributions: %s', (complete) => {
    expect(resolve([], complete)).toEqual({
      established: [],
      possible: [],
      complete,
    })
  })

  it('resolves identical raw keys before evaluating token membership', () => {
    const rawKeys = resolveNgClassRawKeys(
      createNgClassStringContribution('card active'),
      contribution([['card', ['disable']]]),
    )

    expect(resolveDirectiveMembership(rawKeys)).toEqual({
      established: ['active'],
      possible: [],
      complete: true,
    })
  })

  it('preserves overlap after exact raw-key resolution', () => {
    const rawKeys = resolveNgClassRawKeys(
      createNgClassStringContribution('card active'),
      contribution([['card active', ['disable']]]),
    )

    expect(resolveDirectiveMembership(rawKeys)).toEqual({
      established: [],
      possible: ['card', 'active'],
      complete: true,
    })
  })
})
