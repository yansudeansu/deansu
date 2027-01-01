import { describe, expect, it } from 'vitest'
import { createClassEvidence } from '../src/class-evidence.js'
import {
  analyzeStringCompositionEvidence,
  type StringValueFragment,
} from '../src/string-composition-evidence.js'

function analyze(fragments: readonly (string | null)[]) {
  return analyzeStringCompositionEvidence(
    fragments.map((value): StringValueFragment =>
      value === null ? { kind: 'unknown' } : { kind: 'known', value },
    ),
  )
}

describe('analyzeStringCompositionEvidence', () => {
  describe('complete composition', () => {
    it.each([
      { fragments: [], names: [] },
      { fragments: [''], names: [] },
      { fragments: ['', ''], names: [] },
      { fragments: ['card'], names: ['card'] },
      { fragments: ['card', '-active'], names: ['card-active'] },
      { fragments: ['card', ' active'], names: ['card', 'active'] },
      { fragments: ['card ', 'active'], names: ['card', 'active'] },
      { fragments: ['card', '', '-active'], names: ['card-active'] },
      { fragments: ['card card'], names: ['card'] },
      { fragments: ['card ', 'card ', 'active'], names: ['card', 'active'] },
      { fragments: [' ', '\t', '\n'], names: [] },
      { fragments: ['card,active'], names: ['card,active'] },
    ])('composes $fragments', ({ fragments, names }) => {
      expect(analyze(fragments)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('unknown fragment boundaries', () => {
    it.each([
      { fragments: [null], names: [] },
      { fragments: [null, null], names: [] },
      { fragments: ['card', null], names: [] },
      { fragments: ['card ', null], names: ['card'] },
      { fragments: [null, 'card'], names: [] },
      { fragments: [null, ' card'], names: ['card'] },
      { fragments: ['card-', null], names: [] },
      { fragments: [null, '-card active'], names: ['active'] },
      { fragments: ['card ', null, ' active'], names: ['card', 'active'] },
      { fragments: ['card', null, 'active'], names: [] },
      { fragments: [null, 'card active label', null], names: ['active'] },
      { fragments: [null, ' card active ', null], names: ['card', 'active'] },
      { fragments: [null, ' card', null], names: [] },
      { fragments: [null, 'card ', null], names: [] },
      { fragments: ['card active', null], names: ['card'] },
      { fragments: [null, 'card active'], names: ['active'] },
    ])('preserves independent membership in $fragments', ({ fragments, names }) => {
      expect(analyze(fragments)).toEqual(createClassEvidence(names, [], false))
    })
  })

  describe('repeated token positions', () => {
    it.each([
      { fragments: ['card card', null], names: ['card'] },
      { fragments: [null, 'card card'], names: ['card'] },
      { fragments: [null, 'card card', null], names: [] },
      { fragments: [null, 'card card card', null], names: ['card'] },
      { fragments: [null, 'card active card', null], names: ['active'] },
      { fragments: ['card active card', null], names: ['card', 'active'] },
      { fragments: ['card ', null, ' card'], names: ['card'] },
      { fragments: ['card ', null, 'card'], names: ['card'] },
    ])('filters boundaries before deduplication in $fragments', ({ fragments, names }) => {
      expect(analyze(fragments)).toEqual(createClassEvidence(names, [], false))
    })
  })

  describe('empty fragments and consecutive unknowns', () => {
    it.each([
      { fragments: ['', null, ''], names: [] },
      { fragments: ['card', '', null], names: [] },
      { fragments: [null, '', 'card'], names: [] },
      { fragments: ['card', ' ', null], names: ['card'] },
      { fragments: [null, ' ', 'card'], names: ['card'] },
      { fragments: ['card ', null, '', null, ' active'], names: ['card', 'active'] },
      { fragments: [null, '', null, ' card ', null], names: ['card'] },
      { fragments: [null, ' ', null], names: [] },
    ])('preserves boundaries across $fragments', ({ fragments, names }) => {
      expect(analyze(fragments)).toEqual(createClassEvidence(names, [], false))
    })
  })

  describe('CSS whitespace', () => {
    it.each([' ', '\t', '\n', '\r', '\f'])('recognizes CSS whitespace %j', (whitespace) => {
      expect(analyze([`card${whitespace}`, null, `${whitespace}active`])).toEqual(
        createClassEvidence(['card', 'active'], [], false),
      )
    })

    it.each(['\v', '\u00a0', '\ufeff', '\u2003'])(
      'preserves non-CSS whitespace %j inside class tokens',
      (whitespace) => {
        const name = `card${whitespace}active`

        expect(analyze([name])).toEqual(createClassEvidence([name], [], true))
      },
    )

    it.each(['\v', '\u00a0', '\ufeff', '\u2003'])(
      'does not treat non-CSS whitespace %j as a known boundary',
      (whitespace) => {
        expect(analyze([`card${whitespace}`, null, `${whitespace}active`])).toEqual(
          createClassEvidence([], [], false),
        )
      },
    )
  })
})
