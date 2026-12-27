import type { MappedSourceContent, SourceDocument, SourceOffsetRange } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createMappedSourceLocationMapper } from '../src/source-mapping.js'
import { createSourceLocationResolver } from '../src/source.js'

function createFixture(
  authored = String.raw`.c\u0061rd`,
  value = '.card',
  ranges: readonly SourceOffsetRange[] = [
    { startOffset: 0, endOffset: 1 },
    { startOffset: 1, endOffset: 2 },
    { startOffset: 2, endOffset: 8 },
    { startOffset: 8, endOffset: 9 },
    { startOffset: 9, endOffset: 10 },
  ],
) {
  const prefix = 'class Card {\n  styles = "'
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: prefix + authored + '"\n}',
  }

  const fragment: SourceDocument = {
    uri: 'file:///card.component.css',
    languageId: 'css',
    content: value,
  }

  const mappedContent: MappedSourceContent = { value, ranges }
  const resolveOriginal = createSourceLocationResolver(document)
  const resolveFragment = createSourceLocationResolver(fragment)
  const location = resolveOriginal(prefix.length, prefix.length + authored.length)

  return {
    document,
    fragment,
    location,
    mappedContent,
    resolveFragment,
    original: (start: number, end: number) =>
      resolveOriginal(prefix.length + start, prefix.length + end),
    map: createMappedSourceLocationMapper(document, fragment, location, mappedContent),
  }
}

describe('createMappedSourceLocationMapper', () => {
  it('maps decoded characters to their complete authored escape ranges', () => {
    const { map, resolveFragment, original } = createFixture()

    expect(map(resolveFragment(2, 3))).toEqual(original(2, 8))
    expect(map(resolveFragment(1, 5))).toEqual(original(1, 10))
    expect(map(resolveFragment(0, 5))).toEqual(original(0, 10))
  })

  it('preserves ordinary characters surrounding decoded escapes', () => {
    const { map, resolveFragment, original } = createFixture()

    expect(map(resolveFragment(0, 2))).toEqual(original(0, 2))
    expect(map(resolveFragment(3, 5))).toEqual(original(8, 10))
  })

  it('anchors zero-length locations to the following authored character', () => {
    const { map, resolveFragment, original } = createFixture()

    expect(map(resolveFragment(0, 0))).toEqual(original(0, 0))
    expect(map(resolveFragment(2, 2))).toEqual(original(2, 2))
    expect(map(resolveFragment(3, 3))).toEqual(original(8, 8))
    expect(map(resolveFragment(5, 5))).toEqual(original(10, 10))
  })

  it('supports identical ranges for decoded surrogate pairs', () => {
    const { map, resolveFragment, original } = createFixture(String.raw`\u{1F3A8}`, '🎨', [
      { startOffset: 0, endOffset: 9 },
      { startOffset: 0, endOffset: 9 },
    ])

    expect(map(resolveFragment(0, 1))).toEqual(original(0, 9))
    expect(map(resolveFragment(1, 2))).toEqual(original(0, 9))
    expect(map(resolveFragment(0, 2))).toEqual(original(0, 9))
    expect(map(resolveFragment(1, 1))).toEqual(original(0, 0))
  })

  it.each(['\n', '\r\n', '\r'])(
    'preserves original positions across removed line continuations %j',
    (newline) => {
      const authored = 'a\\' + newline + 'b'
      const second = authored.length - 1
      const { map, resolveFragment, original } = createFixture(authored, 'ab', [
        { startOffset: 0, endOffset: 1 },
        { startOffset: second, endOffset: second + 1 },
      ])

      expect(map(resolveFragment(0, 2))).toEqual(original(0, authored.length))
      expect(map(resolveFragment(1, 2))).toEqual(original(second, second + 1))
      expect(map(resolveFragment(1, 1))).toEqual(original(second, second))
      expect(map(resolveFragment(1, 2)).range.start).toMatchObject({
        line: 2,
        column: 0,
      })
    },
  )

  it('preserves authored coordinates for decoded newline escapes', () => {
    const { map, resolveFragment, original } = createFixture(String.raw`a\nb`, 'a\nb', [
      { startOffset: 0, endOffset: 1 },
      { startOffset: 1, endOffset: 3 },
      { startOffset: 3, endOffset: 4 },
    ])

    expect(map(resolveFragment(1, 2))).toEqual(original(1, 3))
    expect(map(resolveFragment(2, 3))).toEqual(original(3, 4))
    expect(map(resolveFragment(2, 3)).range.start.line).toBe(1)
  })

  it('handles removed characters at both authored boundaries', () => {
    const authored = '\\\na\\\n'
    const { map, resolveFragment, original } = createFixture(authored, 'a', [
      { startOffset: 2, endOffset: 3 },
    ])

    expect(map(resolveFragment(0, 0))).toEqual(original(2, 2))
    expect(map(resolveFragment(0, 1))).toEqual(original(2, 3))
    expect(map(resolveFragment(1, 1))).toEqual(original(5, 5))
  })

  it('supports empty decoded content with nonempty authored content', () => {
    const { map, resolveFragment, original } = createFixture('\\\n', '', [])

    expect(map(resolveFragment(0, 0))).toEqual(original(0, 0))
  })

  it('supports entirely empty source content', () => {
    const { map, resolveFragment, original } = createFixture('', '', [])

    expect(map(resolveFragment(0, 0))).toEqual(original(0, 0))
  })

  it('rejects original locations belonging to another document', () => {
    const { document, fragment, location, mappedContent } = createFixture()

    expect(() =>
      createMappedSourceLocationMapper(
        document,
        fragment,
        { ...location, uri: 'file:///other.ts' },
        mappedContent,
      ),
    ).toThrow('Embedded source belongs to a different document')
  })

  it('rejects invalid original source ranges', () => {
    const { document, fragment, location, mappedContent } = createFixture()

    expect(() =>
      createMappedSourceLocationMapper(
        document,
        fragment,
        {
          ...location,
          range: {
            ...location.range,
            start: { ...location.range.start, offset: -1 },
          },
        },
        mappedContent,
      ),
    ).toThrow(RangeError)
  })

  it('rejects fragments that differ from the decoded value', () => {
    const { document, fragment, location, mappedContent } = createFixture()

    expect(() =>
      createMappedSourceLocationMapper(
        document,
        { ...fragment, content: '.other' },
        location,
        mappedContent,
      ),
    ).toThrow('Embedded source does not match the decoded content')
  })

  it.each([{ ranges: [] }, { ranges: [{ startOffset: 0, endOffset: 1 }] }])(
    'rejects mapping lengths that differ from the decoded length: $ranges',
    ({ ranges }) => {
      const { document, fragment, location, mappedContent } = createFixture()

      expect(() =>
        createMappedSourceLocationMapper(document, fragment, location, {
          ...mappedContent,
          ranges,
        }),
      ).toThrow('Decoded source mapping length does not match the fragment')
    },
  )

  it.each([
    [-1, 1],
    [0, 11],
    [2, 1],
    [1, 1],
    [0.5, 1],
    [0, 1.5],
    [Number.NaN, 1],
    [0, Number.POSITIVE_INFINITY],
  ])('rejects invalid authored mapping ranges %s..%s', (startOffset, endOffset) => {
    const { document, fragment, location, mappedContent } = createFixture()

    expect(() =>
      createMappedSourceLocationMapper(document, fragment, location, {
        ...mappedContent,
        ranges: [{ startOffset, endOffset }, ...mappedContent.ranges.slice(1)],
      }),
    ).toThrow('Invalid decoded source mapping range')
  })

  it.each([
    [
      { startOffset: 2, endOffset: 3 },
      { startOffset: 0, endOffset: 1 },
    ],
    [
      { startOffset: 0, endOffset: 2 },
      { startOffset: 1, endOffset: 2 },
    ],
    [
      { startOffset: 0, endOffset: 2 },
      { startOffset: 0, endOffset: 1 },
    ],
  ])('rejects reversed or partially overlapping mappings: %j, %j', (first, second) => {
    const { document, fragment, location, mappedContent } = createFixture()

    expect(() =>
      createMappedSourceLocationMapper(document, fragment, location, {
        ...mappedContent,
        ranges: [first, second, ...mappedContent.ranges.slice(2)],
      }),
    ).toThrow('Decoded source mapping ranges are out of order or overlap')
  })

  it('rejects locations belonging to another fragment', () => {
    const { map, resolveFragment } = createFixture()

    expect(() =>
      map({
        ...resolveFragment(0, 1),
        uri: 'file:///other.css',
      }),
    ).toThrow('Location belongs to a different source fragment')
  })

  it.each([
    [-1, 1],
    [0, 6],
    [3, 2],
    [0.5, 1],
    [0, 1.5],
    [Number.NaN, 1],
    [0, Number.POSITIVE_INFINITY],
  ])('rejects invalid decoded offsets %s..%s', (start, end) => {
    const { map, resolveFragment } = createFixture()
    const location = resolveFragment(0, 1)

    expect(() =>
      map({
        ...location,
        range: {
          start: { ...location.range.start, offset: start },
          end: { ...location.range.end, offset: end },
        },
      }),
    ).toThrow(RangeError)
  })
})
