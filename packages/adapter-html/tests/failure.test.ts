import type { SourceDocument } from '@deansu/contracts'
import { parse } from 'parse5'
import { describe, expect, it, vi } from 'vitest'

import { mapAttributeValue } from '../src/attribute-value.js'
import { normalizeElements } from '../src/element.js'
import { htmlAdapter } from '../src/index.js'

vi.mock('parse5', { spy: true })
vi.mock('../src/attribute-value.js', { spy: true })
vi.mock('../src/element.js', { spy: true })

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }
}

function throwValue(value: unknown): never {
  throw value
}

describe('HTML adapter failure handling', () => {
  it('returns a failed analysis when parsing throws an error', async () => {
    vi.mocked(parse).mockImplementationOnce(() => {
      throw new Error('Unexpected parser failure')
    })

    const document = createDocument('<!doctype html><div></div>')
    const result = await htmlAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'html-parse-failed',
          severity: 'error',
          message: 'Unexpected parser failure',
          source: 'html',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('reports non-Error exceptions during parsing', async () => {
    vi.mocked(parse).mockImplementationOnce(() => throwValue('Non-Error parser failure'))

    const result = await htmlAdapter.analyze(createDocument('<!doctype html><div></div>'))

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'html-parse-failed',
        severity: 'error',
        message: 'Non-Error parser failure',
      },
    ])
  })

  it('reports analysis failures while retaining parser diagnostics', async () => {
    vi.mocked(normalizeElements).mockImplementationOnce(() => {
      throw new Error('Unexpected normalization failure')
    })

    const result = await htmlAdapter.analyze(
      createDocument('<!doctype html><div class="first" class="second"></div>'),
    )

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'html-duplicate-attribute',
        severity: 'error',
      },
      {
        code: 'html-analysis-failed',
        severity: 'error',
        message: 'Unexpected normalization failure',
      },
    ])
  })

  it('reports non-Error exceptions during analysis', async () => {
    vi.mocked(normalizeElements).mockImplementationOnce(() =>
      throwValue('Non-Error normalization failure'),
    )

    const result = await htmlAdapter.analyze(createDocument('<!doctype html><div></div>'))

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()

    expect(result.diagnostics).toMatchObject([
      {
        code: 'html-analysis-failed',
        severity: 'error',
        message: 'Non-Error normalization failure',
      },
    ])
  })

  it('reports missing class reference source mappings', async () => {
    vi.mocked(mapAttributeValue).mockReturnValueOnce({
      value: 'card',
      ranges: [],
    })

    const result = await htmlAdapter.analyze(
      createDocument('<!doctype html><div class="card"></div>'),
    )

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'html-analysis-failed',
        severity: 'error',
        message: 'Missing class reference source mapping',
      },
    ])
  })

  it.each([
    { startOffset: Number.NaN, endOffset: 0 },
    { startOffset: 0, endOffset: Number.NaN },
    { startOffset: -1, endOffset: 0 },
    { startOffset: 2, endOffset: 1 },
    { startOffset: 0, endOffset: 999 },
  ])('omits invalid parser diagnostic ranges: %o', async (offsets) => {
    const actual = await vi.importActual<typeof import('parse5')>('parse5')

    vi.mocked(parse).mockImplementationOnce((content, options) =>
      actual.parse(content, {
        ...options,
        onParseError(error) {
          options?.onParseError?.({
            ...error,
            ...offsets,
          })
        },
      }),
    )

    const result = await htmlAdapter.analyze(
      createDocument('<!doctype html><div class="first" class="second"></div>'),
    )

    expect(result.status).toBe('partial')

    expect(result.diagnostics).toEqual([
      {
        code: 'html-duplicate-attribute',
        severity: 'error',
        message: 'duplicate attribute',
        source: 'html',
      },
    ])

    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'first' }])
  })
})
