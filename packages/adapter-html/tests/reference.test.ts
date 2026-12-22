import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { normalizeElements } from '../src/element.js'
import { parseHtmlDocument } from '../src/parser.js'
import { extractClassReferences } from '../src/reference.js'
import { createHtmlSourceReader } from '../src/source.js'

function analyzeReferences(content: string) {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }

  const { root } = parseHtmlDocument(document, 'fragment')

  if (!root) {
    throw new Error('Expected a parsed HTML tree')
  }

  const source = createHtmlSourceReader(document)

  return extractClassReferences(normalizeElements(root, source), source)
}

describe('extractClassReferences', () => {
  it('extracts static class references with exact source locations', () => {
    const content = '<div class="card active"></div>'
    const result = analyzeReferences(content)

    expect(result.diagnostics).toEqual([])

    expect(result.classReferences).toEqual([
      {
        kind: 'static',
        name: 'card',
        location: {
          uri: 'file:///index.html',
          range: {
            start: { line: 0, column: 12, offset: 12 },
            end: { line: 0, column: 16, offset: 16 },
          },
        },
      },
      {
        kind: 'static',
        name: 'active',
        location: {
          uri: 'file:///index.html',
          range: {
            start: { line: 0, column: 17, offset: 17 },
            end: { line: 0, column: 23, offset: 23 },
          },
        },
      },
    ])
  })

  it('preserves original source ranges for decoded entities', () => {
    const content = '<div class="card&#32;active &amp; &#x1F3A8;"></div>'
    const result = analyzeReferences(content)

    expect(result.diagnostics).toEqual([])

    expect(
      result.classReferences.map((reference) => ({
        ...reference,
        text: content.slice(
          reference.location.range.start.offset,
          reference.location.range.end.offset,
        ),
      })),
    ).toMatchObject([
      { kind: 'static', name: 'card', text: 'card' },
      { kind: 'static', name: 'active', text: 'active' },
      { kind: 'static', name: '&', text: '&amp;' },
      { kind: 'static', name: '🎨', text: '&#x1F3A8;' },
    ])
  })

  it('splits class names using HTML ASCII whitespace', () => {
    const result = analyzeReferences('<div class="a\tb\nc\r\nd\fe f"></div>')

    expect(result.classReferences).toMatchObject([
      { name: 'a' },
      { name: 'b' },
      { name: 'c' },
      { name: 'd' },
      { name: 'e' },
      { name: 'f' },
    ])
  })

  it('preserves non-breaking spaces within class names', () => {
    const result = analyzeReferences('<div class="card&nbsp;active"></div>')

    expect(result.classReferences).toMatchObject([{ name: 'card\u00A0active' }])
  })

  it('preserves repeated class occurrences', () => {
    const result = analyzeReferences('<div class="card card"><span class="card"></span></div>')

    expect(result.classReferences).toMatchObject([
      { name: 'card' },
      { name: 'card' },
      { name: 'card' },
    ])

    expect(
      new Set(result.classReferences.map((reference) => reference.location.range.start.offset))
        .size,
    ).toBe(3)
  })

  it('extracts references from SVG elements and template content', () => {
    const result = analyzeReferences(
      '<svg class="icon"></svg><template><div class="card"></div></template>',
    )

    expect(result.classReferences).toMatchObject([{ name: 'icon' }, { name: 'card' }])
  })

  it('preserves authored source order when the parser rearranges elements', () => {
    const result = analyzeReferences(
      '<table class="table"><div class="moved"></div><tr><td class="cell"></td></tr></table>',
    )

    expect(result.classReferences).toMatchObject([
      { name: 'table' },
      { name: 'moved' },
      { name: 'cell' },
    ])
  })

  it('ignores empty class values and unrelated attributes', () => {
    const result = analyzeReferences(
      '<div class></div><div class=""></div><div class=" "></div><div id="card" data-class="active"></div>',
    )

    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('preserves the first class attribute of a malformed element', () => {
    const result = analyzeReferences('<div class="first" class="second"></div>')

    expect(result.classReferences).toMatchObject([{ name: 'first' }])
  })

  describe('class reference source mapping failures', () => {
    const source = createHtmlSourceReader({
      uri: 'file:///index.html',
      languageId: 'html',
      content: 'class="card"',
    })

    it('reports unavailable class value locations', () => {
      const result = extractClassReferences(
        [
          {
            tagName: 'div',
            origin: 'implicit',
            children: [],
            attributes: [
              {
                name: 'class',
                value: 'card',
                location: source.resolveLocation(0, 12),
              },
            ],
          },
        ],
        source,
      )

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toEqual([
        {
          code: 'html-class-location-unavailable',
          severity: 'warning',
          message: 'Unable to locate the original class attribute value',
          source: 'html',
          location: source.resolveLocation(0, 12),
        },
      ])
    })

    it('reports unavailable locations without fabricating a source range', () => {
      const result = extractClassReferences(
        [
          {
            tagName: 'div',
            origin: 'implicit',
            children: [],
            attributes: [{ name: 'class', value: 'card' }],
          },
        ],
        source,
      )

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toEqual([
        {
          code: 'html-class-location-unavailable',
          severity: 'warning',
          message: 'Unable to locate the original class attribute value',
          source: 'html',
        },
      ])
    })

    it('rejects inconsistent normalized attribute values', () => {
      const valueLocation = source.resolveLocation(7, 11)

      const result = extractClassReferences(
        [
          {
            tagName: 'div',
            origin: 'implicit',
            children: [],
            attributes: [
              {
                name: 'class',
                value: 'different',
                valueLocation,
              },
            ],
          },
        ],
        source,
      )

      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toEqual([
        {
          code: 'html-class-source-mismatch',
          severity: 'warning',
          message: 'Unable to map the normalized class value to its original source',
          source: 'html',
          location: valueLocation,
        },
      ])
    })

    it.each([{ namespace: 'http://example.com/namespace' }, { prefix: 'custom' }])(
      'ignores qualified class attributes: %o',
      (qualification) => {
        const result = extractClassReferences(
          [
            {
              tagName: 'div',
              origin: 'implicit',
              children: [],
              attributes: [
                {
                  name: 'class',
                  value: 'card',
                  ...qualification,
                },
              ],
            },
          ],
          source,
        )

        expect(result.classReferences).toEqual([])
        expect(result.diagnostics).toEqual([])
      },
    )
  })
})
