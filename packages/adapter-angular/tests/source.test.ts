import { identifier } from '@babel/types'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { getNodeLocation, getNodeText } from '../src/node-source.js'
import { createAngularSource } from '../src/source.js'

function createFixture() {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: '// 🎨\r\nclass CardComponent {}',
  }

  const source = createAngularSource(document)
  const name = 'CardComponent'
  const start = document.content.indexOf(name)
  const end = start + name.length

  const node = {
    ...identifier(name),
    start,
    end,
  }

  return { document, source, node, start, end, name }
}

describe('Angular source access', () => {
  it('reads authored source without transforming its content', () => {
    const { document, source } = createFixture()

    expect(source.read(0, document.content.length)).toBe(document.content)
    expect(source.read(3, 5)).toBe('🎨')
    expect(source.read(5, 7)).toBe('\r\n')
  })

  it('resolves original UTF-16 source positions', () => {
    const { document, source, start, end } = createFixture()

    expect(source.location(start, end)).toEqual({
      uri: document.uri,
      range: {
        start: { line: 1, column: 6, offset: start },
        end: { line: 1, column: 19, offset: end },
      },
    })
  })

  it('preserves empty source ranges', () => {
    const { source, start } = createFixture()

    const location = source.location(start, start)

    expect(location.range.start).toEqual(location.range.end)
    expect(source.read(start, start)).toBe('')
  })
})

describe('Angular AST node source access', () => {
  it('resolves authored node locations', () => {
    const { source, node, start, end } = createFixture()

    expect(getNodeLocation(node, source)).toEqual(source.location(start, end))
  })

  it('reads the original node text', () => {
    const { source, node, name } = createFixture()

    expect(getNodeText(node, source)).toBe(name)
  })

  it('preserves authored text instead of using the normalized node name', () => {
    const { source, node, name } = createFixture()

    expect(getNodeText({ ...node, name: 'DifferentName' }, source)).toBe(name)
  })

  it('supports zero-length node locations', () => {
    const { source, node, start } = createFixture()
    const empty = { ...node, end: start }

    expect(getNodeLocation(empty, source)).toEqual(source.location(start, start))
    expect(getNodeText(empty, source)).toBe('')
  })

  it.each(['start', 'end'] as const)('rejects nodes with missing %s offsets', (property) => {
    const { source, node } = createFixture()

    const incomplete = {
      ...identifier(node.name),
      ...(property === 'start' ? { end: node.end } : { start: node.start }),
    }

    expect(getNodeLocation(incomplete, source)).toBeUndefined()
    expect(getNodeText(incomplete, source)).toBeUndefined()
  })

  it.each([
    { start: null, end: 5 },
    { start: 0, end: null },
    { start: 0.5, end: 5 },
    { start: 0, end: 5.5 },
    { start: Number.NaN, end: 5 },
    { start: 0, end: Number.POSITIVE_INFINITY },
    { start: -1, end: 5 },
    { start: 5, end: 4 },
  ])('rejects invalid node offsets: $start to $end', (offsets) => {
    const { source, node } = createFixture()
    const invalid = { ...node, ...offsets }

    expect(getNodeLocation(invalid, source)).toBeUndefined()
    expect(getNodeText(invalid, source)).toBeUndefined()
  })
})
