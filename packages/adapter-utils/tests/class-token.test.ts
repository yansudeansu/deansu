import { describe, expect, it } from 'vitest'
import {
  createStringMapping,
  extractClassTokens,
  extractMappedClassTokens,
  mapJavaScriptString,
} from '../src/index.js'

describe('extractClassTokens', () => {
  it('preserves authored token order and duplicate names', () => {
    expect(extractClassTokens('card active card')).toEqual([
      { name: 'card', startOffset: 0, endOffset: 4 },
      { name: 'active', startOffset: 5, endOffset: 11 },
      { name: 'card', startOffset: 12, endOffset: 16 },
    ])
  })

  it('splits tokens on HTML class whitespace', () => {
    expect(extractClassTokens(' a\tb\nc\rd\fe ')).toEqual([
      { name: 'a', startOffset: 1, endOffset: 2 },
      { name: 'b', startOffset: 3, endOffset: 4 },
      { name: 'c', startOffset: 5, endOffset: 6 },
      { name: 'd', startOffset: 7, endOffset: 8 },
      { name: 'e', startOffset: 9, endOffset: 10 },
    ])
  })

  it.each(['', ' ', '\t\n\f\r '])('omits empty tokens in %j', (value) => {
    expect(extractClassTokens(value)).toEqual([])
  })

  it('does not split tokens on other Unicode whitespace', () => {
    const value = 'one\u00a0two\u2003three\u000bfour'

    expect(extractClassTokens(value)).toEqual([
      { name: value, startOffset: 0, endOffset: value.length },
    ])
  })

  it('preserves UTF-16 offsets for Unicode class names', () => {
    expect(extractClassTokens('🚀 日本語')).toEqual([
      { name: '🚀', startOffset: 0, endOffset: 2 },
      { name: '日本語', startOffset: 3, endOffset: 6 },
    ])
  })
})

describe('extractMappedClassTokens', () => {
  it('maps escaped class names to their authored ranges', () => {
    const mapped = mapJavaScriptString(String.raw`c\u0061rd active`, 'card active', 'string')

    expect(mapped).toBeDefined()

    if (!mapped) {
      throw new Error('Expected a mapped string')
    }

    expect(extractMappedClassTokens(mapped)).toEqual([
      { name: 'card', startOffset: 0, endOffset: 9 },
      { name: 'active', startOffset: 10, endOffset: 16 },
    ])
  })

  it('recognizes whitespace introduced by decoded escapes', () => {
    const mapped = mapJavaScriptString(String.raw`a\tb`, 'a\tb', 'string')

    expect(mapped).toBeDefined()

    if (!mapped) {
      throw new Error('Expected a mapped string')
    }

    expect(extractMappedClassTokens(mapped)).toEqual([
      { name: 'a', startOffset: 0, endOffset: 1 },
      { name: 'b', startOffset: 3, endOffset: 4 },
    ])
  })

  it('preserves authored ranges for escaped astral characters', () => {
    const mapping = createStringMapping()

    mapping.append('🚀', 2, 11)

    const mapped = mapping.finish('🚀')

    if (!mapped) {
      throw new Error('Expected a mapped string')
    }

    expect(extractMappedClassTokens(mapped)).toEqual([
      { name: '🚀', startOffset: 2, endOffset: 11 },
    ])
  })

  it('preserves ranges spanning discontinuous authored fragments', () => {
    const mapping = createStringMapping()

    mapping.appendLiteral('card-', 1)
    mapping.appendLiteral('active', 11)

    const mapped = mapping.finish('card-active')

    if (!mapped) {
      throw new Error('Expected a mapped string')
    }

    expect(extractMappedClassTokens(mapped)).toEqual([
      { name: 'card-active', startOffset: 1, endOffset: 17 },
    ])
  })

  it('supports empty mapped strings', () => {
    expect(extractMappedClassTokens({ value: '', ranges: [] })).toEqual([])
  })

  it('rejects a missing first character range', () => {
    expect(extractMappedClassTokens({ value: 'card', ranges: [] })).toBeUndefined()
  })

  it('rejects a missing last character range', () => {
    expect(
      extractMappedClassTokens({
        value: 'card',
        ranges: [{ startOffset: 0, endOffset: 1 }],
      }),
    ).toBeUndefined()
  })
})
