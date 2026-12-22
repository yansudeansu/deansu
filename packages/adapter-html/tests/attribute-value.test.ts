import { describe, expect, it } from 'vitest'

import { mapAttributeValue } from '../src/attribute-value.js'

describe('mapAttributeValue', () => {
  it('maps an empty value', () => {
    expect(mapAttributeValue('')).toEqual({
      value: '',
      ranges: [],
    })
  })

  it('maps unchanged characters', () => {
    expect(mapAttributeValue('abc')).toEqual({
      value: 'abc',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 2 },
        { startOffset: 2, endOffset: 3 },
      ],
    })
  })

  it('maps a named entity to its complete source range', () => {
    expect(mapAttributeValue('a&amp;b')).toEqual({
      value: 'a&b',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 6 },
        { startOffset: 6, endOffset: 7 },
      ],
    })
  })

  it('maps numeric character references', () => {
    expect(mapAttributeValue('a&#32;b')).toEqual({
      value: 'a b',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 6 },
        { startOffset: 6, endOffset: 7 },
      ],
    })
  })

  it('maps entities producing UTF-16 surrogate pairs', () => {
    expect(mapAttributeValue('&#x1F3A8;')).toEqual({
      value: '🎨',
      ranges: [
        { startOffset: 0, endOffset: 9 },
        { startOffset: 0, endOffset: 9 },
      ],
    })
  })

  it('maps entities producing multiple Unicode characters', () => {
    expect(mapAttributeValue('&NotEqualTilde;')).toEqual({
      value: '\u2242\u0338',
      ranges: [
        { startOffset: 0, endOffset: 15 },
        { startOffset: 0, endOffset: 15 },
      ],
    })
  })

  it('preserves non-breaking spaces', () => {
    expect(mapAttributeValue('&nbsp;')).toEqual({
      value: '\u00A0',
      ranges: [{ startOffset: 0, endOffset: 6 }],
    })
  })

  it('decodes supported entities without semicolons', () => {
    expect(mapAttributeValue('&amp')).toEqual({
      value: '&',
      ranges: [{ startOffset: 0, endOffset: 4 }],
    })
  })

  it.each(['&amp=value', '&unknown;', '&'])('preserves undecodable references: %s', (value) => {
    expect(mapAttributeValue(value)).toEqual({
      value,
      ranges: Array.from({ length: value.length }, (_, offset) => ({
        startOffset: offset,
        endOffset: offset + 1,
      })),
    })
  })

  it('normalizes CRLF and CR source sequences', () => {
    expect(mapAttributeValue('a\r\nb\rc')).toEqual({
      value: 'a\nb\nc',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 3 },
        { startOffset: 3, endOffset: 4 },
        { startOffset: 4, endOffset: 5 },
        { startOffset: 5, endOffset: 6 },
      ],
    })
  })

  it('preserves encoded carriage returns', () => {
    expect(mapAttributeValue('&#13;')).toEqual({
      value: '\r',
      ranges: [{ startOffset: 0, endOffset: 5 }],
    })
  })

  it('normalizes null characters', () => {
    expect(mapAttributeValue('\0')).toEqual({
      value: '\uFFFD',
      ranges: [{ startOffset: 0, endOffset: 1 }],
    })
  })

  it('preserves UTF-16 offsets for literal surrogate pairs', () => {
    expect(mapAttributeValue('🎨')).toEqual({
      value: '🎨',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 2 },
      ],
    })
  })
})
