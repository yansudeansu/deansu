import { mapAttributeValue, mapJavaScriptString } from '@deansu/adapter-utils'
import type { SourceDocument } from '@deansu/contracts'
import { parse } from 'svelte/compiler'
import { describe, expect, it, vi } from 'vitest'
import { normalizeElements } from '../src/element.js'
import { svelteAdapter } from '../src/index.js'
import { parseSvelteDocument } from '../src/parser.js'

vi.mock('@deansu/adapter-utils', { spy: true })
vi.mock('svelte/compiler', { spy: true })
vi.mock('../src/element.js', { spy: true })

function createDocument(content = '<div class="card" />'): SourceDocument {
  return {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }
}

function throwValue(value: unknown): never {
  throw value
}

describe('Svelte adapter failure handling', () => {
  it.each([
    new Error('Unexpected parser failure'),
    'Unexpected parser failure',
    Object.assign(new Error('Unexpected parser failure'), { code: 123 }),
  ])('reports unexpected parser exceptions: %s', async (error) => {
    vi.mocked(parse).mockImplementationOnce(() => throwValue(error))

    const document = createDocument()
    const result = await svelteAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'svelte-parse-failed',
          severity: 'error',
          message: 'Unexpected parser failure',
          source: 'svelte',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it.each([new Error('Unexpected normalization failure'), 'Unexpected normalization failure'])(
    'reports normalization exceptions: %s',
    async (error) => {
      vi.mocked(normalizeElements).mockImplementationOnce(() => throwValue(error))

      const result = await svelteAdapter.analyze(createDocument())

      expect(result.status).toBe('failed')
      expect(result.elements).toBeUndefined()
      expect(result.classReferences).toEqual([])
      expect(result.styleBlocks).toEqual([])
      expect(result.diagnostics).toEqual([
        {
          code: 'svelte-analysis-failed',
          severity: 'error',
          message: 'Unexpected normalization failure',
          source: 'svelte',
        },
      ])
    },
  )

  it.each([
    { value: 'different', ranges: [] },
    { value: 'card', ranges: [] },
    {
      value: 'card',
      ranges: [{ startOffset: 0, endOffset: 1 }],
    },
  ])('reports inconsistent class source mappings: %o', async (mapping) => {
    vi.mocked(mapAttributeValue).mockReturnValueOnce(mapping)

    const result = await svelteAdapter.analyze(
      createDocument('<div class="card" /><style>.card {}</style>'),
    )

    expect(result.status).toBe('partial')
    expect(result.elements).toHaveLength(1)
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.diagnostics).toMatchObject([
      {
        code: 'svelte-class-source-mismatch',
        severity: 'warning',
        source: 'svelte',
        location: {
          uri: 'file:///Example.svelte',
          range: {
            start: { offset: 12 },
            end: { offset: 16 },
          },
        },
      },
    ])
  })

  it('preserves unresolved expressions when JavaScript source mapping fails', async () => {
    vi.mocked(mapJavaScriptString).mockReturnValueOnce(undefined)

    const result = await svelteAdapter.analyze(createDocument(`<div class={'card'} />`))

    expect(result.status).toBe('complete')
    expect(result.classReferences).toMatchObject([{ kind: 'unresolved', expression: "'card'" }])
  })
})

describe('Svelte parser diagnostic locations', () => {
  it.each([
    {},
    { position: null },
    { position: [] },
    { position: ['0', 1] },
    { position: [0, '1'] },
    { position: [Number.NaN, 1] },
    { position: [0, Number.NaN] },
    { position: [0.5, 1] },
    { position: [0, 1.5] },
    { position: [-1, 0] },
    { position: [2, 1] },
    { position: [0, 999] },
  ])('omits unavailable or invalid diagnostic locations: %o', (metadata) => {
    vi.mocked(parse).mockImplementationOnce(() =>
      throwValue(
        Object.assign(new Error('Invalid diagnostic location'), {
          code: 'example_error',
          ...metadata,
        }),
      ),
    )

    const result = parseSvelteDocument(createDocument())

    expect(result.root).toBeUndefined()
    expect(result.diagnostics).toEqual([
      {
        code: 'svelte-parse-error',
        severity: 'error',
        message: 'Invalid diagnostic location',
        source: 'svelte',
      },
    ])
  })
})
