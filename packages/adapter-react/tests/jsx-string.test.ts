import { describe, expect, it } from 'vitest'
import { createJSXStringMapper } from '../src/jsx-string.js'

describe('createJSXStringMapper', () => {
  it('maps named entities to their complete authored ranges', () => {
    const mapString = createJSXStringMapper()

    expect(mapString('a&amp;b', 'a&b')).toEqual({
      value: 'a&b',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 6 },
        { startOffset: 6, endOffset: 7 },
      ],
    })
  })

  it('preserves independent source ranges for cached named entities', () => {
    const mapString = createJSXStringMapper()

    expect(mapString('&amp;', '&')).toEqual({
      value: '&',
      ranges: [{ startOffset: 0, endOffset: 5 }],
    })

    expect(mapString('a&amp;', 'a&')).toEqual({
      value: 'a&',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 6 },
      ],
    })
  })

  it('maps numeric astral entities to both decoded UTF-16 code units', () => {
    const mapString = createJSXStringMapper()

    expect(mapString('&#x1F680;', '🚀')).toEqual({
      value: '🚀',
      ranges: [
        { startOffset: 0, endOffset: 9 },
        { startOffset: 0, endOffset: 9 },
      ],
    })
  })

  it.each(['&unknown;', '&#1114112;', '&#x110000;', '&amp', '&NotEqualTilde;'])(
    'preserves unsupported entities literally: %s',
    (raw) => {
      const mapString = createJSXStringMapper()

      expect(mapString(raw, raw)).toEqual({
        value: raw,
        ranges: Array.from({ length: raw.length }, (_, index) => ({
          startOffset: index,
          endOffset: index + 1,
        })),
      })
    },
  )

  it('rejects mappings inconsistent with the parser value', () => {
    const mapString = createJSXStringMapper()

    expect(mapString('&amp;', '&amp;')).toBeUndefined()
    expect(mapString('card', 'active')).toBeUndefined()
  })

  it('does not retain source offsets between separate mapping calls', () => {
    const mapString = createJSXStringMapper()

    expect(mapString('card', 'card')?.ranges).toHaveLength(4)

    expect(mapString('a', 'a')).toEqual({
      value: 'a',
      ranges: [{ startOffset: 0, endOffset: 1 }],
    })
  })
})
