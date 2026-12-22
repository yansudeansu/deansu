import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { defaultTreeAdapter } from 'parse5'
import { describe, expect, it } from 'vitest'

import { normalizeAttributes } from '../src/attribute.js'
import { parseHtmlDocument } from '../src/parser.js'
import { createHtmlSourceReader } from '../src/source.js'

function createElement(document: SourceDocument) {
  const { root } = parseHtmlDocument(document, 'fragment')
  const element = root?.childNodes.find(defaultTreeAdapter.isElementNode)

  if (!element) {
    throw new Error('Expected an HTML element')
  }

  return element
}

function analyzeAttributes(content: string) {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }

  return normalizeAttributes(createElement(document), createHtmlSourceReader(document))
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('normalizeAttributes', () => {
  it('preserves normalized values and authored source text', () => {
    const content = '<div CLASS="card&#32;active &amp;"></div>'
    const [attribute] = analyzeAttributes(content)

    expect(attribute).toMatchObject({
      name: 'class',
      value: 'card active &',
    })

    expect(readText(content, attribute?.location)).toBe('CLASS="card&#32;active &amp;"')
    expect(readText(content, attribute?.nameLocation)).toBe('CLASS')
    expect(readText(content, attribute?.valueLocation)).toBe('card&#32;active &amp;')
  })

  it('preserves single-quoted and unquoted values', () => {
    const content = "<div data-id=7 title = 'hello world'></div>"
    const [id, title] = analyzeAttributes(content)

    expect(id?.value).toBe('7')
    expect(title?.value).toBe('hello world')
    expect(readText(content, id?.valueLocation)).toBe('7')
    expect(readText(content, title?.valueLocation)).toBe('hello world')
  })

  it('distinguishes boolean attributes from explicitly empty values', () => {
    const content = '<div hidden class=""></div>'
    const [hidden, classAttribute] = analyzeAttributes(content)

    expect(hidden?.value).toBe('')
    expect(hidden).not.toHaveProperty('valueLocation')
    expect(classAttribute?.value).toBe('')
    expect(classAttribute?.valueLocation).toBeDefined()
    expect(readText(content, classAttribute?.valueLocation)).toBe('')
  })

  it('preserves SVG attribute names and namespaces', () => {
    const content = '<svg viewBox="0 0 10 10" xlink:href="#shape"></svg>'
    const [viewBox, href] = analyzeAttributes(content)

    expect(viewBox?.name).toBe('viewBox')
    expect(readText(content, viewBox?.nameLocation)).toBe('viewBox')

    expect(href).toMatchObject({
      name: 'href',
      prefix: 'xlink',
      namespace: 'http://www.w3.org/1999/xlink',
      value: '#shape',
    })

    expect(readText(content, href?.nameLocation)).toBe('xlink:href')
    expect(readText(content, href?.valueLocation)).toBe('#shape')
  })

  it('preserves the first occurrence of a duplicate attribute', () => {
    const content = '<div class="first" class="second"></div>'
    const attributes = analyzeAttributes(content)

    expect(attributes).toHaveLength(1)
    expect(attributes[0]?.value).toBe('first')
    expect(readText(content, attributes[0]?.location)).toBe('class="first"')
  })

  it('returns an empty array for elements without attributes', () => {
    expect(analyzeAttributes('<div></div>')).toEqual([])
  })
})

describe('attribute source location safeguards', () => {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content: '<div class="card"></div>',
  }

  it('preserves attributes without source locations', () => {
    const element = {
      ...createElement(document),
      sourceCodeLocation: null,
    }

    expect(normalizeAttributes(element, createHtmlSourceReader(document))).toEqual([
      {
        name: 'class',
        value: 'card',
      },
    ])
  })

  it('preserves attributes without individual source locations', () => {
    const original = createElement(document)

    const element = {
      ...original,
      attrs: [...original.attrs, { name: 'hidden', value: '' }],
    }

    const attributes = normalizeAttributes(element, createHtmlSourceReader(document))

    expect(attributes[0]?.location).toBeDefined()
    expect(attributes[1]).toEqual({
      name: 'hidden',
      value: '',
    })
  })

  it('does not fabricate name or value ranges for inconsistent source', () => {
    const source = createHtmlSourceReader({
      ...document,
      content: '<div title="card"></div>',
    })

    const [attribute] = normalizeAttributes(createElement(document), source)

    expect(attribute).toMatchObject({
      name: 'class',
      value: 'card',
    })

    expect(attribute).not.toHaveProperty('nameLocation')
    expect(attribute).not.toHaveProperty('valueLocation')
  })

  it('does not fabricate attribute subranges when no name is available', () => {
    const source = createHtmlSourceReader({
      ...document,
      content: `<div ${' '.repeat(12)}></div>`,
    })

    const [attribute] = normalizeAttributes(createElement(document), source)

    expect(attribute).toMatchObject({
      name: 'class',
      value: 'card',
    })

    expect(attribute).not.toHaveProperty('nameLocation')
    expect(attribute).not.toHaveProperty('valueLocation')
  })
})
