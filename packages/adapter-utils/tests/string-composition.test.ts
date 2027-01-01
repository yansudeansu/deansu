import { describe, expect, it } from 'vitest'
import {
  analyzeStringComposition,
  createStringMapping,
  mapJavaScriptString,
  type StringCompositionFragment,
} from '../src/index.js'

function known(value: string, startOffset: number): StringCompositionFragment {
  const mapping = createStringMapping()

  mapping.appendLiteral(value, 0)

  const mapped = mapping.finish(value)

  if (!mapped) {
    throw new Error('Expected a mapped string')
  }

  return { kind: 'known', mapped, startOffset }
}

function unknown(startOffset: number, endOffset: number): StringCompositionFragment {
  return { kind: 'unknown', startOffset, endOffset }
}

describe('analyzeStringComposition', () => {
  describe('JavaScript whitespace mode', () => {
    it.each([
      '\u00a0',
      '\u000b',
      '\u1680',
      '\u2003',
      '\u2028',
      '\u2029',
      '\u202f',
      '\u205f',
      '\u3000',
      '\ufeff',
    ])('establishes token boundaries for %j', (separator) => {
      expect(analyzeStringComposition([known(`card${separator}active`, 1)], 'javascript')).toEqual([
        { kind: 'known', name: 'card', startOffset: 1, endOffset: 5 },
        { kind: 'known', name: 'active', startOffset: 6, endOffset: 12 },
      ])
    })

    it('preserves default CSS whitespace semantics', () => {
      const fragments = [known('card\u00a0active', 1)]

      expect(analyzeStringComposition(fragments)).toEqual([
        {
          kind: 'known',
          name: 'card\u00a0active',
          startOffset: 1,
          endOffset: 12,
        },
      ])

      expect(analyzeStringComposition(fragments, 'css')).toEqual(
        analyzeStringComposition(fragments),
      )
    })

    it('establishes boundaries across known fragments', () => {
      expect(
        analyzeStringComposition([known('card', 1), known('\u00a0active', 11)], 'javascript'),
      ).toEqual([
        { kind: 'known', name: 'card', startOffset: 1, endOffset: 5 },
        { kind: 'known', name: 'active', startOffset: 12, endOffset: 18 },
      ])
    })

    it('establishes a boundary before an unknown fragment', () => {
      expect(
        analyzeStringComposition([known('card\u00a0', 1), unknown(10, 17)], 'javascript'),
      ).toEqual([{ kind: 'known', name: 'card', startOffset: 1, endOffset: 5 }, unknown(10, 17)])
    })

    it('establishes a boundary after an unknown fragment', () => {
      expect(
        analyzeStringComposition([unknown(0, 7), known('\u2003active', 11)], 'javascript'),
      ).toEqual([unknown(0, 7), { kind: 'known', name: 'active', startOffset: 12, endOffset: 18 }])
    })

    it('establishes boundaries between unknown fragments', () => {
      expect(
        analyzeStringComposition(
          [unknown(0, 7), known('\u00a0card\u2003', 11), unknown(20, 27)],
          'javascript',
        ),
      ).toEqual([
        unknown(0, 7),
        { kind: 'known', name: 'card', startOffset: 12, endOffset: 16 },
        unknown(20, 27),
      ])
    })

    it('preserves uncertainty without an established boundary', () => {
      expect(analyzeStringComposition([known('card-', 1), unknown(10, 17)], 'javascript')).toEqual([
        unknown(10, 17),
      ])
    })

    it('preserves repeated occurrences and UTF-16 offsets', () => {
      expect(analyzeStringComposition([known('🎨card\u00a0🎨card', 1)], 'javascript')).toEqual([
        { kind: 'known', name: '🎨card', startOffset: 1, endOffset: 7 },
        { kind: 'known', name: '🎨card', startOffset: 8, endOffset: 14 },
      ])
    })

    it('ignores whitespace-only fragments', () => {
      expect(analyzeStringComposition([known('\u00a0\u2003\ufeff', 1)], 'javascript')).toEqual([])
    })

    it.each(['\u200b', '\u0085'])('preserves non-whitespace characters %j', (separator) => {
      const fragments = [known(`card${separator}active`, 1)]

      expect(analyzeStringComposition(fragments, 'javascript')).toEqual(
        analyzeStringComposition(fragments),
      )
    })
  })

  it('supports empty compositions', () => {
    expect(analyzeStringComposition([])).toEqual([])
    expect(analyzeStringComposition([known('', 0)])).toEqual([])
  })

  it('combines adjacent known fragments into complete tokens', () => {
    expect(analyzeStringComposition([known('card-', 1), known('active', 11)])).toEqual([
      { kind: 'known', name: 'card-active', startOffset: 1, endOffset: 17 },
    ])
  })

  it('preserves known whitespace boundaries across fragments', () => {
    expect(analyzeStringComposition([known('card ', 1), known('active', 11)])).toEqual([
      { kind: 'known', name: 'card', startOffset: 1, endOffset: 5 },
      { kind: 'known', name: 'active', startOffset: 11, endOffset: 17 },
    ])
  })

  it('preserves complete tokens before unknown fragments', () => {
    expect(analyzeStringComposition([known('card ', 1), unknown(10, 17)])).toEqual([
      { kind: 'known', name: 'card', startOffset: 1, endOffset: 5 },
      unknown(10, 17),
    ])
  })

  it('preserves complete tokens after unknown fragments', () => {
    expect(analyzeStringComposition([unknown(0, 7), known(' active', 11)])).toEqual([
      unknown(0, 7),
      { kind: 'known', name: 'active', startOffset: 12, endOffset: 18 },
    ])
  })

  it('omits incomplete tokens before unknown fragments', () => {
    expect(analyzeStringComposition([known('card-', 1), unknown(10, 17)])).toEqual([
      unknown(10, 17),
    ])
  })

  it('omits incomplete tokens after unknown fragments', () => {
    expect(analyzeStringComposition([unknown(0, 7), known('-active', 11)])).toEqual([unknown(0, 7)])
  })

  it('preserves complete tokens surrounding unknown fragments', () => {
    expect(
      analyzeStringComposition([known('card ', 1), unknown(10, 17), known(' active', 21)]),
    ).toEqual([
      { kind: 'known', name: 'card', startOffset: 1, endOffset: 5 },
      unknown(10, 17),
      { kind: 'known', name: 'active', startOffset: 22, endOffset: 28 },
    ])
  })

  it('preserves interior tokens between incomplete boundaries', () => {
    expect(
      analyzeStringComposition([
        unknown(0, 7),
        known('prefix card active suffix', 11),
        unknown(40, 47),
      ]),
    ).toEqual([
      unknown(0, 7),
      { kind: 'known', name: 'card', startOffset: 18, endOffset: 22 },
      { kind: 'known', name: 'active', startOffset: 23, endOffset: 29 },
      unknown(40, 47),
    ])
  })

  it('omits tokens surrounded by adjacent unknown fragments', () => {
    expect(analyzeStringComposition([unknown(0, 7), known('card', 11), unknown(20, 27)])).toEqual([
      unknown(0, 7),
      unknown(20, 27),
    ])
  })

  it('preserves consecutive unknown fragments', () => {
    expect(analyzeStringComposition([unknown(0, 7), unknown(10, 17)])).toEqual([
      unknown(0, 7),
      unknown(10, 17),
    ])
  })

  it('does not introduce boundaries for empty known fragments', () => {
    expect(
      analyzeStringComposition([
        known('card-', 1),
        known('', 8),
        unknown(12, 19),
        known('', 23),
        known('active', 27),
      ]),
    ).toEqual([unknown(12, 19)])
  })

  it('recognizes whitespace in separate known fragments', () => {
    expect(
      analyzeStringComposition([
        unknown(0, 7),
        known(' ', 11),
        known('card', 15),
        known(' ', 23),
        unknown(27, 34),
      ]),
    ).toEqual([
      unknown(0, 7),
      { kind: 'known', name: 'card', startOffset: 15, endOffset: 19 },
      unknown(27, 34),
    ])
  })

  it('preserves duplicate tokens', () => {
    expect(analyzeStringComposition([known('card card', 1)])).toEqual([
      { kind: 'known', name: 'card', startOffset: 1, endOffset: 5 },
      { kind: 'known', name: 'card', startOffset: 6, endOffset: 10 },
    ])
  })

  it('preserves decoded escapes across composed fragments', () => {
    const mapped = mapJavaScriptString(String.raw`c\u0061`, 'ca', 'string')

    if (!mapped) {
      throw new Error('Expected a mapped string')
    }

    expect(
      analyzeStringComposition([{ kind: 'known', mapped, startOffset: 1 }, known('rd', 13)]),
    ).toEqual([{ kind: 'known', name: 'card', startOffset: 1, endOffset: 15 }])
  })

  it('does not treat nonbreaking spaces as token boundaries', () => {
    expect(analyzeStringComposition([known('card\u00a0', 1), unknown(10, 17)])).toEqual([
      unknown(10, 17),
    ])
  })

  it('rejects inconsistent mapped fragments', () => {
    expect(
      analyzeStringComposition([
        {
          kind: 'known',
          mapped: { value: 'card', ranges: [] },
          startOffset: 0,
        },
      ]),
    ).toBeUndefined()
  })
})
