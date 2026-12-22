import type { SourceDocument } from '@deansu/contracts'
import { parse } from 'css-tree'
import { describe, expect, it, vi } from 'vitest'
import { normalizeStylesheet } from '../src/stylesheet.js'

import { cssAdapter } from '../src/index.js'

vi.mock('css-tree', { spy: true })
vi.mock('../src/stylesheet.js', { spy: true })

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }
}

function throwValue(value: unknown): never {
  throw value
}

describe('CSS adapter failure handling', () => {
  it('returns a failed analysis when parsing throws an error', async () => {
    vi.mocked(parse).mockImplementationOnce(() => {
      throw new Error('Unexpected parser failure')
    })

    const document = createDocument('.button {}')
    const result = await cssAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'css-parse-failed',
          severity: 'error',
          message: 'Unexpected parser failure',
          source: 'css',
        },
      ],
      rules: [],
      classDefinitions: [],
    })
  })

  it('rejects unexpected parser result types', async () => {
    vi.mocked(parse).mockReturnValueOnce({
      type: 'Raw',
      value: '.button {}',
    })

    const result = await cssAdapter.analyze(createDocument('.button {}'))

    expect(result.status).toBe('failed')
    expect(result.rules).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-parse-failed',
        severity: 'error',
        message: 'Expected a CSS stylesheet',
      },
    ])
  })

  it('reports normalization failures while retaining parser diagnostics', async () => {
    const actual = await vi.importActual<typeof import('css-tree')>('css-tree')

    vi.mocked(parse).mockImplementationOnce((content, options) =>
      actual.parse(content, {
        ...options,
        positions: false,
      }),
    )

    const document = createDocument('.broken { color red; height: 1px; }')
    const result = await cssAdapter.analyze(document)

    expect(result.status).toBe('failed')
    expect(result.rules).toEqual([])
    expect(result.classDefinitions).toEqual([])

    expect(result.diagnostics).toEqual([
      {
        code: 'css-syntax-error',
        severity: 'error',
        message: 'Colon is expected',
        source: 'css',
      },
      {
        code: 'css-normalization-failed',
        severity: 'error',
        message: 'Missing source location for CSS node: Selector',
        source: 'css',
      },
    ])
  })

  it('reports non-Error exceptions during parsing', async () => {
    vi.mocked(parse).mockImplementationOnce(() => throwValue('Non-Error parser failure'))

    const result = await cssAdapter.analyze(createDocument('.button {}'))

    expect(result.status).toBe('failed')
    expect(result.rules).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-parse-failed',
        severity: 'error',
        message: 'Non-Error parser failure',
      },
    ])
  })

  it('reports non-Error exceptions during normalization', async () => {
    vi.mocked(normalizeStylesheet).mockImplementationOnce(() =>
      throwValue('Non-Error normalization failure'),
    )

    const result = await cssAdapter.analyze(createDocument('.button {}'))

    expect(result.status).toBe('failed')
    expect(result.rules).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-normalization-failed',
        severity: 'error',
        message: 'Non-Error normalization failure',
      },
    ])
  })
})
