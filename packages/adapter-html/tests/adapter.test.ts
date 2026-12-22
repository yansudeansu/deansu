import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { createHtmlAdapter, htmlAdapter } from '../src/index.js'

function createDocument(content: string, languageId = 'html'): SourceDocument {
  return {
    uri: 'file:///index.html',
    languageId,
    content,
  }
}

describe('htmlAdapter', () => {
  it('implements the framework adapter contract', () => {
    expect(htmlAdapter).toMatchObject({
      id: 'html',
      kind: 'framework',
      supportedLanguageIds: ['html'],
    })
  })

  it('analyzes a complete HTML document', async () => {
    const content =
      '<!doctype html><html><head><style>.card { color: red; }</style></head><body><main class="card active"></main></body></html>'

    const result = await htmlAdapter.analyze(createDocument(content))

    expect(result.documentUri).toBe('file:///index.html')
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(result.elements).toMatchObject([
      {
        tagName: 'html',
        origin: 'authored',
        children: [
          {
            tagName: 'head',
            children: [{ tagName: 'style' }],
          },
          {
            tagName: 'body',
            children: [{ tagName: 'main' }],
          },
        ],
      },
    ])

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'active' },
    ])

    expect(result.styleBlocks).toHaveLength(1)

    const [block] = result.styleBlocks

    expect(
      content.slice(block?.location.range.start.offset, block?.location.range.end.offset),
    ).toBe('.card { color: red; }')
  })

  it('supports explicit fragment analysis', async () => {
    const adapter = createHtmlAdapter({ mode: 'fragment' })
    const result = await adapter.analyze(createDocument('<div class="card"></div>'))

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.elements).toMatchObject([{ tagName: 'div', origin: 'authored' }])
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
  })

  it('returns partial results for malformed markup', async () => {
    const adapter = createHtmlAdapter({ mode: 'fragment' })
    const result = await adapter.analyze(
      createDocument('<div class="first" class="second"></div><section class="valid"></section>'),
    )

    expect(result.status).toBe('partial')

    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'html-duplicate-attribute',
        severity: 'error',
      }),
    )

    expect(result.elements).toHaveLength(2)
    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'first' },
      { kind: 'static', name: 'valid' },
    ])
  })

  it('rejects unsupported languages', async () => {
    const result = await htmlAdapter.analyze(createDocument('.card {}', 'css'))

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])

    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'html-unsupported-language',
        severity: 'error',
      }),
    )
  })

  it('successfully analyzes an empty fragment', async () => {
    const adapter = createHtmlAdapter({ mode: 'fragment' })
    const result = await adapter.analyze(createDocument(''))

    expect(result.status).toBe('complete')
    expect(result.elements).toEqual([])
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.diagnostics).toEqual([])
  })
})
