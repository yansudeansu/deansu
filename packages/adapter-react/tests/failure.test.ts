import { parse } from '@babel/parser'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { reactAdapter } from '../src/index.js'
import { discoverMarkup } from '../src/markup.js'
import { parseReactDocument } from '../src/parser.js'

vi.mock('@babel/parser', { spy: true })
vi.mock('../src/markup.js', { spy: true })

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.jsx',
    languageId: 'javascriptreact',
    content,
  }
}

function throwValue(value: unknown): never {
  throw value
}

describe('React adapter failure handling', () => {
  it('returns a failed analysis when parsing throws an error', async () => {
    vi.mocked(parse).mockImplementationOnce(() => {
      throw new Error('Unexpected parser failure')
    })

    const document = createDocument('const element = <div />')
    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'react-parse-failed',
          severity: 'error',
          message: 'Unexpected parser failure',
          source: 'react',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('reports non-Error exceptions during parsing', async () => {
    vi.mocked(parse).mockImplementationOnce(() => throwValue('Non-Error parser failure'))

    const document = createDocument('const element = <div />')
    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'react-parse-failed',
          severity: 'error',
          message: 'Non-Error parser failure',
          source: 'react',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it.each([undefined, null, '6', Number.NaN, Number.POSITIVE_INFINITY, 6.5, -1, 999])(
    'omits invalid parser diagnostic positions: %j',
    (pos) => {
      vi.mocked(parse).mockImplementationOnce(() => {
        throw Object.assign(new Error('Invalid parser position'), { pos })
      })

      const document = createDocument('const element = <div />')
      const result = parseReactDocument(document)

      expect(result).toEqual({
        diagnostics: [
          {
            code: 'react-parse-failed',
            severity: 'error',
            message: 'Invalid parser position',
            source: 'react',
          },
        ],
      })
    },
  )

  it('returns a failed analysis when markup discovery throws an error', async () => {
    vi.mocked(discoverMarkup).mockImplementationOnce(() => {
      throw new Error('Unexpected analysis failure')
    })

    const document = createDocument('const element = <div />')
    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'react-analysis-failed',
          severity: 'error',
          message: 'Unexpected analysis failure',
          source: 'react',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('reports non-Error exceptions during analysis', async () => {
    vi.mocked(discoverMarkup).mockImplementationOnce(() => throwValue('Non-Error analysis failure'))

    const document = createDocument('const element = <div />')
    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'react-analysis-failed',
          severity: 'error',
          message: 'Non-Error analysis failure',
          source: 'react',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('retains parser diagnostics when subsequent analysis fails', async () => {
    const document = createDocument('export const Example = () => <div className="card"></span>')

    const parsed = parseReactDocument(document)

    expect(parsed.ast?.type).toBe('File')
    expect(parsed.diagnostics).toHaveLength(1)

    vi.mocked(discoverMarkup).mockImplementationOnce(() => {
      throw new Error('Unexpected analysis failure')
    })

    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        ...parsed.diagnostics,
        {
          code: 'react-analysis-failed',
          severity: 'error',
          message: 'Unexpected analysis failure',
          source: 'react',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })
})
