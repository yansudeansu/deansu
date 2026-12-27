import { describe, expect, it } from 'vitest'
import { mapJavaScriptString } from '../src/javascript-string.js'
import { createJSXStringMapper } from '../src/jsx-string.js'
import { decodeStringEscape } from '../src/string-escape.js'
import { createStringMapping } from '../src/string-mapping.js'

describe('createStringMapping', () => {
  it('maps literal characters to individual UTF-16 source ranges', () => {
    const mapping = createStringMapping()

    mapping.appendLiteral('a🚀', 4)

    expect(mapping.finish('a🚀')).toEqual({
      value: 'a🚀',
      ranges: [
        { startOffset: 4, endOffset: 5 },
        { startOffset: 5, endOffset: 6 },
        { startOffset: 6, endOffset: 7 },
      ],
    })
  })

  it('maps decoded astral characters to their entire authored range', () => {
    const mapping = createStringMapping()

    mapping.append('🚀', 2, 11)

    expect(mapping.finish('🚀')).toEqual({
      value: '🚀',
      ranges: [
        { startOffset: 2, endOffset: 11 },
        { startOffset: 2, endOffset: 11 },
      ],
    })
  })

  it('combines literal and decoded source ranges', () => {
    const mapping = createStringMapping()

    mapping.appendLiteral('ca', 0)
    mapping.append('r', 2, 8)
    mapping.appendLiteral('d', 8)

    expect(mapping.finish('card')).toEqual({
      value: 'card',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 2 },
        { startOffset: 2, endOffset: 8 },
        { startOffset: 8, endOffset: 9 },
      ],
    })
  })

  it('does not create decoded ranges for removed source characters', () => {
    const mapping = createStringMapping()

    mapping.appendLiteral('a', 0)
    mapping.append('', 1, 3)
    mapping.appendLiteral('b', 3)

    expect(mapping.finish('ab')).toEqual({
      value: 'ab',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 3, endOffset: 4 },
      ],
    })
  })

  it('supports empty mapped strings', () => {
    const mapping = createStringMapping()

    expect(mapping.finish('')).toEqual({
      value: '',
      ranges: [],
    })
  })

  it('rejects mismatched decoded values', () => {
    const mapping = createStringMapping()

    mapping.appendLiteral('card', 0)

    expect(mapping.finish('other')).toBeUndefined()
    expect(mapping.finish('CARD')).toBeUndefined()
  })

  it('preserves previously completed mappings when additional text is appended', () => {
    const mapping = createStringMapping()

    mapping.appendLiteral('a', 0)

    const first = mapping.finish('a')

    mapping.appendLiteral('b', 1)

    expect(first).toEqual({
      value: 'a',
      ranges: [{ startOffset: 0, endOffset: 1 }],
    })

    expect(mapping.finish('ab')).toEqual({
      value: 'ab',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 2 },
      ],
    })
  })
})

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

describe('mapJavaScriptString', () => {
  it('maps hexadecimal escapes to their original source ranges', () => {
    expect(mapJavaScriptString(String.raw`a\x62c`, 'abc', 'string')).toEqual({
      value: 'abc',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 5 },
        { startOffset: 5, endOffset: 6 },
      ],
    })
  })

  it('maps Unicode code point escapes using UTF-16 ranges', () => {
    expect(mapJavaScriptString(String.raw`\u{1F680}`, '🚀', 'string')).toEqual({
      value: '🚀',
      ranges: [
        { startOffset: 0, endOffset: 9 },
        { startOffset: 0, endOffset: 9 },
      ],
    })
  })

  it('preserves separate source ranges for escaped surrogate pairs', () => {
    expect(mapJavaScriptString(String.raw`\uD83D\uDE80`, '🚀', 'string')).toEqual({
      value: '🚀',
      ranges: [
        { startOffset: 0, endOffset: 6 },
        { startOffset: 6, endOffset: 12 },
      ],
    })
  })

  it('preserves source gaps created by line continuations', () => {
    expect(mapJavaScriptString('a\\\r\nb', 'ab', 'string')).toEqual({
      value: 'ab',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 4, endOffset: 5 },
      ],
    })
  })

  it('maps normalized template literal line endings', () => {
    expect(mapJavaScriptString('a\r\nb\rc', 'a\nb\nc', 'template')).toEqual({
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

  it('rejects invalid escape sequences', () => {
    expect(mapJavaScriptString(String.raw`\xGG`, 'invalid', 'string')).toBeUndefined()
  })

  it('rejects mismatched decoded string values', () => {
    expect(mapJavaScriptString(String.raw`\u0061`, 'b', 'string')).toBeUndefined()
  })
})

describe('decodeStringEscape', () => {
  it.each([
    [String.raw`\b`, '\b', 2],
    [String.raw`\f`, '\f', 2],
    [String.raw`\n`, '\n', 2],
    [String.raw`\r`, '\r', 2],
    [String.raw`\t`, '\t', 2],
    [String.raw`\v`, '\v', 2],
    [String.raw`\0`, '\0', 2],
    [String.raw`\\`, '\\', 2],
    [String.raw`\'`, "'", 2],
    [String.raw`\"`, '"', 2],
    [String.raw`\q`, 'q', 2],
    [String.raw`\x61`, 'a', 4],
    [String.raw`\u0061`, 'a', 6],
    [String.raw`\u{61}`, 'a', 6],
    [String.raw`\u{1F680}`, '🚀', 9],
    [String.raw`\u{10FFFF}`, '\u{10FFFF}', 10],
    ['\\\n', '', 2],
    ['\\\r', '', 2],
    ['\\\r\n', '', 3],
    ['\\\u2028', '', 2],
    ['\\\u2029', '', 2],
  ] as const)('decodes %j with its authored length', (raw, value, length) => {
    expect(decodeStringEscape(raw, 0)).toEqual({ value, length })
  })

  it('decodes escapes at nonzero source offsets', () => {
    expect(decodeStringEscape(String.raw`ca\u0072d`, 2)).toEqual({
      value: 'r',
      length: 6,
    })
  })

  it.each([
    '',
    'card',
    '\\',
    String.raw`\x`,
    String.raw`\x1`,
    String.raw`\xGG`,
    String.raw`\u`,
    String.raw`\u123`,
    String.raw`\uGGGG`,
    String.raw`\u{}`,
    String.raw`\u{61`,
    String.raw`\u{GG}`,
    String.raw`\u{110000}`,
    String.raw`\01`,
    String.raw`\08`,
    String.raw`\1`,
    String.raw`\7`,
    String.raw`\8`,
    String.raw`\9`,
  ])('rejects unsupported or incomplete escapes: %j', (raw) => {
    expect(decodeStringEscape(raw, 0)).toBeUndefined()
  })
})
