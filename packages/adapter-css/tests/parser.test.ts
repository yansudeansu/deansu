import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { parseCssDocument } from '../src/parser.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }
}

describe('parseCssDocument', () => {
  it('parses a valid stylesheet', () => {
    const result = parseCssDocument(createDocument('.button { color: red; }'))

    expect(result.diagnostics).toEqual([])
    expect(result.stylesheet?.type).toBe('StyleSheet')
    expect(result.stylesheet?.children.toArray()).toMatchObject([
      {
        type: 'Rule',
        prelude: { type: 'SelectorList' },
        block: { type: 'Block' },
      },
    ])
  })

  it('parses an empty stylesheet', () => {
    const result = parseCssDocument(createDocument(''))

    expect(result.diagnostics).toEqual([])
    expect(result.stylesheet?.children.toArray()).toEqual([])
  })

  it('preserves the original document URI and source offsets', () => {
    const document = createDocument('/* 🎨 */\r\n.button { color: red; }')
    const result = parseCssDocument(document)
    const rule = result.stylesheet?.children.toArray()[0]

    expect(rule?.loc).toMatchObject({
      source: document.uri,
      start: { offset: 10 },
      end: { offset: document.content.length },
    })
  })

  it('reports recoverable CSS syntax errors', () => {
    const document = createDocument('.broken { color red; height: 1px; }')
    const result = parseCssDocument(document)

    expect(result.stylesheet).toBeDefined()
    expect(result.diagnostics).toEqual([
      {
        code: 'css-syntax-error',
        severity: 'error',
        message: 'Colon is expected',
        source: 'css',
        location: {
          uri: document.uri,
          range: {
            start: { line: 0, column: 10, offset: 10 },
            end: { line: 0, column: 20, offset: 20 },
          },
        },
      },
    ])
  })

  it('preserves valid declarations after a syntax error', () => {
    const result = parseCssDocument(createDocument('.broken { color red; height: 1px; }'))
    const rule = result.stylesheet?.children.toArray()[0]

    const children = rule?.type === 'Rule' ? rule.block.children.toArray() : []

    expect(children).toMatchObject([{ type: 'Raw' }, { type: 'Declaration', property: 'height' }])
  })
})
