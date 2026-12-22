import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { parseHtmlDocument } from '../src/parser.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }
}

describe('parseHtmlDocument', () => {
  it('parses a complete HTML document', () => {
    const result = parseHtmlDocument(
      createDocument('<!doctype html><html><head></head><body></body></html>'),
    )

    expect(result.diagnostics).toEqual([])
    expect(result.root?.nodeName).toBe('#document')
    expect(result.root?.childNodes.map((node) => node.nodeName)).toEqual(['#documentType', 'html'])
  })

  it('parses an HTML fragment', () => {
    const result = parseHtmlDocument(createDocument('<div class="card"></div>'), 'fragment')

    expect(result.diagnostics).toEqual([])
    expect(result.root?.nodeName).toBe('#document-fragment')
    expect(result.root?.childNodes.map((node) => node.nodeName)).toEqual(['div'])
  })

  it('parses an empty fragment', () => {
    const result = parseHtmlDocument(createDocument(''), 'fragment')

    expect(result.diagnostics).toEqual([])
    expect(result.root?.childNodes).toEqual([])
  })

  it('preserves implicitly created elements', () => {
    const result = parseHtmlDocument(createDocument('<!doctype html><main></main>'))

    const html = result.root?.childNodes.find((node) => node.nodeName === 'html')

    expect(html).toBeDefined()
    expect(html?.sourceCodeLocation).toBeFalsy()
  })

  it('preserves original UTF-16 source offsets', () => {
    const prefix = '<!-- 🎨 -->\r\n'
    const markup = '<div class="card"></div>'
    const result = parseHtmlDocument(createDocument(prefix + markup), 'fragment')

    const element = result.root?.childNodes.find((node) => node.nodeName === 'div')

    expect(element).toMatchObject({
      sourceCodeLocation: {
        startOffset: prefix.length,
        endOffset: prefix.length + markup.length,
      },
    })
  })

  it('reports recoverable HTML syntax errors', () => {
    const result = parseHtmlDocument(
      createDocument('<div class="first" class="second"><span>hello</div>'),
      'fragment',
    )

    expect(result.root).toBeDefined()
    expect(result.diagnostics).toContainEqual({
      code: 'html-duplicate-attribute',
      severity: 'error',
      message: 'duplicate attribute',
      source: 'html',
      location: {
        uri: 'file:///index.html',
        range: {
          start: { line: 0, column: 24, offset: 24 },
          end: { line: 0, column: 24, offset: 24 },
        },
      },
    })
  })

  it('preserves valid elements after a syntax error', () => {
    const result = parseHtmlDocument(
      createDocument('<div class="first" class="second"></div><section></section>'),
      'fragment',
    )

    expect(result.diagnostics).toHaveLength(1)
    expect(result.root?.childNodes.map((node) => node.nodeName)).toEqual(['div', 'section'])
  })
})
