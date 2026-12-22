import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { defaultTreeAdapter } from 'parse5'
import { describe, expect, it } from 'vitest'

import { normalizeElements } from '../src/element.js'
import { parseHtmlDocument, type HtmlParseMode } from '../src/parser.js'
import { createHtmlSourceReader } from '../src/source.js'

function analyzeElements(content: string, mode: HtmlParseMode = 'fragment') {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }

  const { root } = parseHtmlDocument(document, mode)

  if (!root) {
    throw new Error('Expected a parsed HTML tree')
  }

  return normalizeElements(root, createHtmlSourceReader(document))
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('normalizeElements', () => {
  it('preserves parent-child relationships', () => {
    const elements = analyzeElements(
      '<main><section><article></article></section><footer></footer></main>',
    )

    expect(elements).toMatchObject([
      {
        tagName: 'main',
        children: [
          {
            tagName: 'section',
            children: [{ tagName: 'article', children: [] }],
          },
          {
            tagName: 'footer',
            children: [],
          },
        ],
      },
    ])
  })

  it('preserves document order while excluding non-element nodes', () => {
    const elements = analyzeElements(
      '<!-- comment -->text<header></header><main></main><footer></footer>',
    )

    expect(elements.map((element) => element.tagName)).toEqual(['header', 'main', 'footer'])
  })

  it('preserves authored element and tag locations', () => {
    const content = '<section class="card">🎨</section>'
    const [element] = analyzeElements(content)

    expect(element).toMatchObject({
      tagName: 'section',
      origin: 'authored',
      attributes: [{ name: 'class', value: 'card' }],
    })

    expect(readText(content, element?.location)).toBe(content)
    expect(readText(content, element?.startTagLocation)).toBe('<section class="card">')
    expect(readText(content, element?.endTagLocation)).toBe('</section>')
  })

  it('preserves implicit elements without fabricating source locations', () => {
    const [html] = analyzeElements(
      '<!doctype html><table><tr><td>hello</td></tr></table>',
      'document',
    )

    const body = html?.children[1]
    const table = body?.children[0]
    const tbody = table?.children[0]

    expect(html).toMatchObject({ tagName: 'html', origin: 'implicit' })
    expect(body).toMatchObject({ tagName: 'body', origin: 'implicit' })
    expect(table).toMatchObject({ tagName: 'table', origin: 'authored' })
    expect(tbody).toMatchObject({ tagName: 'tbody', origin: 'implicit' })

    expect(tbody).not.toHaveProperty('location')
    expect(tbody).not.toHaveProperty('startTagLocation')
    expect(tbody).not.toHaveProperty('endTagLocation')
    expect(tbody?.children[0]?.tagName).toBe('tr')
  })

  it('preserves void elements without end tags', () => {
    const content = '<img src="image.png">'
    const [element] = analyzeElements(content)

    expect(element?.origin).toBe('authored')
    expect(readText(content, element?.location)).toBe(content)
    expect(readText(content, element?.startTagLocation)).toBe(content)
    expect(element).not.toHaveProperty('endTagLocation')
  })

  it('preserves elements with omitted closing tags', () => {
    const content = '<div><span>hello</div>'
    const [div] = analyzeElements(content)
    const span = div?.children[0]

    expect(span?.origin).toBe('authored')
    expect(readText(content, span?.location)).toBe('<span>hello')
    expect(span).not.toHaveProperty('endTagLocation')
  })

  it('preserves element namespaces', () => {
    const [element] = analyzeElements('<div><svg><circle /></svg></div>')

    expect(element?.namespace).toBe('http://www.w3.org/1999/xhtml')
    expect(element?.children[0]?.namespace).toBe('http://www.w3.org/2000/svg')
    expect(element?.children[0]?.children[0]?.tagName).toBe('circle')
  })

  it('preserves template content separately from ordinary children', () => {
    const [template] = analyzeElements('<template><div class="card"></div></template>')

    expect(template?.children).toEqual([])
    expect(template?.templateContent).toMatchObject([
      {
        tagName: 'div',
        origin: 'authored',
        attributes: [{ name: 'class', value: 'card' }],
      },
    ])
  })

  it('returns an empty element tree for an empty fragment', () => {
    expect(analyzeElements('')).toEqual([])
  })

  it('preserves authored elements without opening tag locations', () => {
    const document: SourceDocument = {
      uri: 'file:///index.html',
      languageId: 'html',
      content: '<div></div>',
    }

    const { root } = parseHtmlDocument(document, 'fragment')
    const element = root?.childNodes.find(defaultTreeAdapter.isElementNode)

    if (!root || !element?.sourceCodeLocation) {
      throw new Error('Expected an authored HTML element')
    }

    const { startTag, ...location } = element.sourceCodeLocation

    expect(startTag).toBeDefined()

    const [normalized] = normalizeElements(
      {
        ...root,
        childNodes: [
          {
            ...element,
            sourceCodeLocation: location,
          },
        ],
      },
      createHtmlSourceReader(document),
    )

    expect(normalized?.origin).toBe('authored')
    expect(normalized?.location).toBeDefined()
    expect(normalized?.endTagLocation).toBeDefined()
    expect(normalized).not.toHaveProperty('startTagLocation')
  })
})
