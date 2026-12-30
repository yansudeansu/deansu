import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { normalizeElements } from '../src/element.js'
import { parseHtmlDocument } from '../src/parser.js'
import { createHtmlSourceReader } from '../src/source.js'
import { extractStyleBlocks } from '../src/style-block.js'

function analyzeStyleBlocks(content: string) {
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

  return extractStyleBlocks(normalizeElements(root, source), source)
}

describe('extractStyleBlocks', () => {
  it('extracts CSS with exact source locations', () => {
    const content = '<style>.card { color: red; }</style>'
    const blocks = analyzeStyleBlocks(content)

    expect(blocks).toEqual([
      {
        applicability: {
          conditions: [],
          limitations: [],
        },
        languageId: 'css',
        scopes: [],
        location: {
          uri: 'file:///index.html',
          range: {
            start: { line: 0, column: 7, offset: 7 },
            end: { line: 0, column: 28, offset: 28 },
          },
        },
      },
    ])
  })

  it('preserves original whitespace and line endings', () => {
    const css = '\r\n  .card { color: red; }\r\n'
    const content = `<style>${css}</style>`
    const [block] = analyzeStyleBlocks(content)

    expect(block).toBeDefined()
    expect(
      content.slice(block?.location.range.start.offset, block?.location.range.end.offset),
    ).toBe(css)
  })

  it('preserves multiple stylesheets in source order', () => {
    const content = '<style>.a {}</style><div></div><style>.b {}</style>'

    expect(
      analyzeStyleBlocks(content).map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['.a {}', '.b {}'])
  })

  it.each(['', 'text/css', 'TEXT/CSS'])('accepts CSS stylesheet type: %s', (type) => {
    expect(analyzeStyleBlocks(`<style type="${type}">.card {}</style>`)).toHaveLength(1)
  })

  it('ignores unsupported stylesheet types', () => {
    expect(analyzeStyleBlocks('<style type="text/scss">.card {}</style>')).toEqual([])
  })

  it('preserves empty stylesheets', () => {
    expect(analyzeStyleBlocks('<style></style>')).toEqual([
      {
        applicability: {
          conditions: [],
          limitations: [],
        },
        languageId: 'css',
        scopes: [],
        location: {
          uri: 'file:///index.html',
          range: {
            start: { line: 0, column: 7, offset: 7 },
            end: { line: 0, column: 7, offset: 7 },
          },
        },
      },
    ])
  })

  it('extracts stylesheets within template content', () => {
    expect(analyzeStyleBlocks('<template><style>.card {}</style></template>')).toHaveLength(1)
  })

  it('does not extract an unterminated stylesheet', () => {
    expect(analyzeStyleBlocks('<style>.card {}')).toEqual([])
  })

  it('ignores unrelated elements and inline style attributes', () => {
    expect(
      analyzeStyleBlocks('<script>const value = 1</script><div style="color: red"></div>'),
    ).toEqual([])
  })

  it('does not treat foreign namespace stylesheets as HTML raw text', () => {
    expect(analyzeStyleBlocks('<svg><style>circle { fill: red; }</style></svg>')).toEqual([])
  })
})
