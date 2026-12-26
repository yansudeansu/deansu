import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createEmbeddedSourceLocationMapper, createSourceLocationResolver } from '../src/index.js'

function createFixture(
  prefix = '<style scoped>\n',
  content = '.label { color: red; }',
  suffix = '\n</style>',
) {
  const document: SourceDocument = {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content: prefix + content + suffix,
  }

  const fragment: SourceDocument = {
    uri: 'file:///Example.vue.embedded.css',
    languageId: 'css',
    content,
  }

  const resolveOriginal = createSourceLocationResolver(document)
  const resolveFragment = createSourceLocationResolver(fragment)
  const location = resolveOriginal(prefix.length, prefix.length + content.length)

  return {
    document,
    fragment,
    location,
    resolveOriginal,
    resolveFragment,
    map: createEmbeddedSourceLocationMapper(document, fragment, location),
  }
}

describe('createEmbeddedSourceLocationMapper', () => {
  it('maps fragment locations to the original document', () => {
    const { map, resolveFragment, resolveOriginal } = createFixture()

    expect(map(resolveFragment(0, 6))).toEqual(resolveOriginal(15, 21))
  })

  it('preserves the complete embedded source range', () => {
    const { map, resolveFragment, fragment, location } = createFixture()

    expect(map(resolveFragment(0, fragment.content.length))).toEqual(location)
  })

  it('recalculates columns for fragments starting mid-line', () => {
    const { map, resolveFragment } = createFixture('<style>')

    expect(map(resolveFragment(0, 6))).toEqual({
      uri: 'file:///Example.vue',
      range: {
        start: { line: 0, column: 7, offset: 7 },
        end: { line: 0, column: 13, offset: 13 },
      },
    })
  })

  it.each(['\n', '\r\n', '\r'])('preserves source positions with line ending %j', (newline) => {
    const prefix = `<template />${newline}<style scoped>${newline}`
    const content = `.card {}${newline}.label {}`
    const { map, resolveFragment } = createFixture(prefix, content)
    const start = content.indexOf('.label')

    expect(map(resolveFragment(start, start + 6))).toEqual({
      uri: 'file:///Example.vue',
      range: {
        start: {
          line: 3,
          column: 0,
          offset: prefix.length + start,
        },
        end: {
          line: 3,
          column: 6,
          offset: prefix.length + start + 6,
        },
      },
    })
  })

  it('preserves UTF-16 offsets around Unicode characters', () => {
    const prefix = '<!-- 🎨 -->\n<style scoped>\n'
    const content = '/* 🎨 */ .label {}'
    const { map, resolveFragment, document } = createFixture(prefix, content)

    const start = content.indexOf('.label')
    const mapped = map(resolveFragment(start, start + 6))

    expect(mapped.range.start.offset).toBe(prefix.length + start)
    expect(mapped.range.start.column).toBe(start)

    expect(document.content.slice(mapped.range.start.offset, mapped.range.end.offset)).toBe(
      '.label',
    )
  })

  it('supports empty embedded fragments', () => {
    const { map, resolveFragment, location } = createFixture('<style>', '', '</style>')

    expect(map(resolveFragment(0, 0))).toEqual(location)
  })

  it('supports zero-length locations at the fragment end', () => {
    const { map, resolveFragment, fragment, location } = createFixture()

    const end = fragment.content.length

    expect(map(resolveFragment(end, end))).toEqual({
      uri: location.uri,
      range: {
        start: location.range.end,
        end: location.range.end,
      },
    })
  })

  it('rejects embedded ranges belonging to another document', () => {
    const { document, fragment, location } = createFixture()

    expect(() =>
      createEmbeddedSourceLocationMapper(document, fragment, {
        ...location,
        uri: 'file:///Other.vue',
      }),
    ).toThrow('Embedded source belongs to a different document')
  })

  it('rejects fragments that differ from the original source', () => {
    const { document, fragment, location } = createFixture()

    expect(() =>
      createEmbeddedSourceLocationMapper(document, { ...fragment, content: '.other {}' }, location),
    ).toThrow('Embedded source does not match the original document')
  })

  it('rejects invalid original source ranges', () => {
    const { document, fragment, location } = createFixture()

    expect(() =>
      createEmbeddedSourceLocationMapper(document, fragment, {
        ...location,
        range: {
          ...location.range,
          start: { ...location.range.start, offset: -1 },
        },
      }),
    ).toThrow(RangeError)
  })

  it('rejects locations belonging to another fragment', () => {
    const { map, resolveFragment } = createFixture()

    expect(() =>
      map({
        ...resolveFragment(0, 6),
        uri: 'file:///Other.css',
      }),
    ).toThrow('Location belongs to a different source fragment')
  })

  it.each([
    [-1, 6],
    [0, 100],
    [6, 2],
    [0.5, 6],
    [0, 6.5],
    [Number.NaN, 6],
    [0, Number.POSITIVE_INFINITY],
  ])('rejects invalid fragment offsets %s..%s', (start, end) => {
    const { map, resolveFragment } = createFixture()
    const location = resolveFragment(0, 6)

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
