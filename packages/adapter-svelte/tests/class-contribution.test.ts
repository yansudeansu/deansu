import { createClassEvidence } from '@deansu/adapter-utils'
import { describe, expect, it } from 'vitest'
import { applyClassContributions } from '../src/class-contribution.js'
import type { ClassContribution } from '../src/class-contribution.js'

function apply(...contributions: ClassContribution[]) {
  return applyClassContributions(createClassEvidence([], [], true), contributions)
}

describe('applyClassContributions', () => {
  it('preserves empty complete evidence', () => {
    expect(apply()).toEqual(createClassEvidence([], [], true))
  })

  it('establishes enabled names', () => {
    expect(apply({ kind: 'enable', names: ['card', 'active'] })).toEqual(
      createClassEvidence(['card', 'active'], [], true),
    )
  })

  it('deduplicates repeated additions', () => {
    expect(apply({ kind: 'enable', names: ['card'] }, { kind: 'enable', names: ['card'] })).toEqual(
      createClassEvidence(['card'], [], true),
    )
  })

  it('removes previously enabled names', () => {
    expect(
      apply({ kind: 'enable', names: ['card', 'active'] }, { kind: 'disable', names: ['card'] }),
    ).toEqual(createClassEvidence(['active'], [], true))
  })

  it('allows additions after removals', () => {
    expect(
      apply({ kind: 'disable', names: ['card'] }, { kind: 'enable', names: ['card'] }),
    ).toEqual(createClassEvidence(['card'], [], true))
  })

  it('restores removed membership', () => {
    expect(
      apply(
        { kind: 'enable', names: ['card'] },
        { kind: 'disable', names: ['card'] },
        { kind: 'enable', names: ['card'] },
      ),
    ).toEqual(createClassEvidence(['card'], [], true))
  })

  it('does not introduce disabled names', () => {
    expect(apply({ kind: 'disable', names: ['card'] })).toEqual(createClassEvidence([], [], true))
  })

  it('records uncertain additions', () => {
    expect(apply({ kind: 'uncertain', names: ['card'] })).toEqual(
      createClassEvidence([], ['card'], true),
    )
  })

  it('downgrades established membership selectively', () => {
    expect(
      apply({ kind: 'enable', names: ['card', 'active'] }, { kind: 'uncertain', names: ['card'] }),
    ).toEqual(createClassEvidence(['active'], ['card'], true))
  })

  it('resolves uncertain membership through addition', () => {
    expect(
      apply({ kind: 'uncertain', names: ['card'] }, { kind: 'enable', names: ['card'] }),
    ).toEqual(createClassEvidence(['card'], [], true))
  })

  it('resolves uncertain membership through removal', () => {
    expect(
      apply({ kind: 'uncertain', names: ['card'] }, { kind: 'disable', names: ['card'] }),
    ).toEqual(createClassEvidence([], [], true))
  })

  it('downgrades established names after an unknown contribution', () => {
    expect(
      apply(
        { kind: 'enable', names: ['card'] },
        { kind: 'uncertain', names: ['active'] },
        { kind: 'unknown' },
      ),
    ).toEqual(createClassEvidence([], ['active', 'card'], false))
  })

  it('establishes later additions without restoring completeness', () => {
    expect(apply({ kind: 'unknown' }, { kind: 'enable', names: ['card'] })).toEqual(
      createClassEvidence(['card'], [], false),
    )
  })

  it('preserves incompleteness after a known removal', () => {
    expect(
      apply(
        { kind: 'enable', names: ['card'] },
        { kind: 'unknown' },
        { kind: 'disable', names: ['card'] },
      ),
    ).toEqual(createClassEvidence([], [], false))
  })

  it('preserves uncertainty across repeated unknown contributions', () => {
    expect(
      apply(
        { kind: 'enable', names: ['card'] },
        { kind: 'unknown' },
        { kind: 'enable', names: ['active'] },
        { kind: 'unknown' },
      ),
    ).toEqual(createClassEvidence([], ['card', 'active'], false))
  })

  it('preserves existing incomplete evidence', () => {
    expect(applyClassContributions(createClassEvidence(['card'], ['active'], false), [])).toEqual(
      createClassEvidence(['card'], ['active'], false),
    )
  })

  it('does not mutate initial evidence', () => {
    const initial = createClassEvidence(['card'], ['active'], true)

    expect(
      applyClassContributions(initial, [
        { kind: 'disable', names: ['card'] },
        { kind: 'enable', names: ['active'] },
      ]),
    ).toEqual(createClassEvidence(['active'], [], true))

    expect(initial).toEqual(createClassEvidence(['card'], ['active'], true))
  })

  describe.each(['\v', '\u00a0', '\ufeff'])(
    'removal-sensitive membership with separator %j',
    (separator) => {
      const token = `card${separator}active`

      it.each(['card', 'active'])('downgrades compound membership when removing %s', (name) => {
        expect(
          apply({ kind: 'enable', names: [token, 'other'] }, { kind: 'disable', names: [name] }),
        ).toEqual(createClassEvidence(['other'], [token], false))
      })

      it('preserves unrelated compound membership', () => {
        expect(
          apply({ kind: 'enable', names: [token, 'other'] }, { kind: 'disable', names: ['other'] }),
        ).toEqual(createClassEvidence([token], [], true))
      })

      it('preserves uncertainty for conditional removal', () => {
        expect(
          apply(
            { kind: 'enable', names: [token, 'other'] },
            { kind: 'uncertain', names: ['card'] },
          ),
        ).toEqual(createClassEvidence(['other'], [token, 'card'], false))
      })

      it('handles previously possible compound membership', () => {
        expect(
          apply({ kind: 'uncertain', names: [token] }, { kind: 'disable', names: ['card'] }),
        ).toEqual(createClassEvidence([], [token], false))
      })

      it('preserves uncertainty for transformed middle tokens', () => {
        const compound = `before${separator}card${separator}after`

        expect(
          apply({ kind: 'enable', names: [compound] }, { kind: 'disable', names: ['card'] }),
        ).toEqual(createClassEvidence([], [compound], false))
      })

      it('establishes subsequent explicit additions', () => {
        expect(
          apply(
            { kind: 'enable', names: [token] },
            { kind: 'disable', names: ['card'] },
            { kind: 'enable', names: ['card'] },
          ),
        ).toEqual(createClassEvidence(['card'], [token], false))
      })

      it('handles removal-sensitive initial evidence', () => {
        expect(
          applyClassContributions(createClassEvidence([token, 'other'], [], true), [
            { kind: 'disable', names: ['active'] },
          ]),
        ).toEqual(createClassEvidence(['other'], [token], false))
      })

      it('does not confuse substrings with removable names', () => {
        expect(
          apply({ kind: 'enable', names: [token] }, { kind: 'disable', names: ['car'] }),
        ).toEqual(createClassEvidence([token], [], true))
      })
    },
  )

  describe('unknown additive contributions', () => {
    it('marks empty evidence incomplete', () => {
      expect(apply({ kind: 'unknown-addition' })).toEqual(createClassEvidence([], [], false))
    })

    it('preserves established membership', () => {
      expect(apply({ kind: 'enable', names: ['card'] }, { kind: 'unknown-addition' })).toEqual(
        createClassEvidence(['card'], [], false),
      )
    })

    it('preserves possible membership', () => {
      expect(apply({ kind: 'uncertain', names: ['card'] }, { kind: 'unknown-addition' })).toEqual(
        createClassEvidence([], ['card'], false),
      )
    })

    it('establishes subsequent known additions', () => {
      expect(apply({ kind: 'unknown-addition' }, { kind: 'enable', names: ['card'] })).toEqual(
        createClassEvidence(['card'], [], false),
      )
    })

    it('allows subsequent known removals', () => {
      expect(
        apply(
          { kind: 'enable', names: ['card', 'active'] },
          { kind: 'unknown-addition' },
          { kind: 'disable', names: ['card'] },
        ),
      ).toEqual(createClassEvidence(['active'], [], false))
    })

    it('does not restore certainty after arbitrary contributions', () => {
      expect(
        apply(
          { kind: 'enable', names: ['card'] },
          { kind: 'unknown' },
          { kind: 'unknown-addition' },
        ),
      ).toEqual(createClassEvidence([], ['card'], false))
    })

    it('allows subsequent arbitrary contributions to downgrade membership', () => {
      expect(
        apply(
          { kind: 'enable', names: ['card'] },
          { kind: 'unknown-addition' },
          { kind: 'unknown' },
        ),
      ).toEqual(createClassEvidence([], ['card'], false))
    })
  })

  it('preserves CSS tokens containing non-CSS whitespace', () => {
    expect(apply({ kind: 'enable', names: ['card\u00a0active'] })).toEqual(
      createClassEvidence(['card\u00a0active'], [], true),
    )
  })
})
