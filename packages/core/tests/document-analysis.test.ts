import type {
  FrameworkAdapter,
  FrameworkAnalysisResult,
  SourceDocument,
  StylingAdapter,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'

import { analyzeDocument } from '../src/document-analysis.js'

const cssDocument = Object.freeze({
  uri: 'file:///styles.css',
  languageId: 'css',
  content: '.button { color: red; }',
}) satisfies SourceDocument

const htmlDocument = Object.freeze({
  uri: 'file:///index.html',
  languageId: 'html',
  content: '<button class="button"></button>',
}) satisfies SourceDocument

function createStylingResult(document: SourceDocument): StylingAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'complete',
    diagnostics: [],
    rules: [],
    classDefinitions: [],
  }
}

function createFrameworkResult(document: SourceDocument): FrameworkAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'complete',
    diagnostics: [],
    classReferences: [],
    styleBlocks: [],
  }
}

function createStylingAdapter(analyze: StylingAdapter['analyze']): StylingAdapter {
  return {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze,
  }
}

function createFrameworkAdapter(analyze: FrameworkAdapter['analyze']): FrameworkAdapter {
  return {
    id: 'test-html',
    kind: 'framework',
    supportedLanguageIds: ['html'],
    analyze,
  }
}

function throwValue(value: unknown): never {
  throw value
}

describe('analyzeDocument', () => {
  it('executes a synchronous styling adapter', async () => {
    const analyze = vi.fn(createStylingResult)
    const adapter = createStylingAdapter(analyze)

    const result = await analyzeDocument(cssDocument, adapter)

    expectTypeOf(result.kind).toEqualTypeOf<'styling'>()
    expectTypeOf(result.result).toEqualTypeOf<StylingAnalysisResult>()

    expect(analyze).toHaveBeenCalledExactlyOnceWith(cssDocument)

    expect(result).toEqual({
      document: cssDocument,
      adapterId: adapter.id,
      kind: 'styling',
      result: createStylingResult(cssDocument),
    })

    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.result)).toBe(true)
  })

  it('executes a synchronous framework adapter', async () => {
    const analyze = vi.fn(createFrameworkResult)
    const adapter = createFrameworkAdapter(analyze)

    const result = await analyzeDocument(htmlDocument, adapter)

    expectTypeOf(result.kind).toEqualTypeOf<'framework'>()
    expectTypeOf(result.result).toEqualTypeOf<FrameworkAnalysisResult>()

    expect(analyze).toHaveBeenCalledExactlyOnceWith(htmlDocument)

    expect(result).toEqual({
      document: htmlDocument,
      adapterId: adapter.id,
      kind: 'framework',
      result: createFrameworkResult(htmlDocument),
    })

    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.result)).toBe(true)
  })

  it('executes an asynchronous styling adapter', async () => {
    const adapter = createStylingAdapter((document) =>
      Promise.resolve(createStylingResult(document)),
    )

    const result = await analyzeDocument(cssDocument, adapter)

    expect(result.result).toEqual(createStylingResult(cssDocument))
  })

  it('executes an asynchronous framework adapter', async () => {
    const adapter = createFrameworkAdapter((document) =>
      Promise.resolve(createFrameworkResult(document)),
    )

    const result = await analyzeDocument(htmlDocument, adapter)

    expect(result.result).toEqual(createFrameworkResult(htmlDocument))
  })

  it.each(['partial', 'failed'] as const)(
    'preserves adapter-provided %s styling results',
    async (status) => {
      const expected = {
        ...createStylingResult(cssDocument),
        status,
        diagnostics: [
          {
            code: 'css-example-diagnostic',
            severity: 'error',
            message: 'Example diagnostic',
            source: 'css',
          },
        ],
      } satisfies StylingAnalysisResult

      const result = await analyzeDocument(
        cssDocument,
        createStylingAdapter(() => expected),
      )

      expect(result.result).toEqual(expected)
      expect(result.result).not.toBe(expected)
    },
  )

  it.each(['partial', 'failed'] as const)(
    'preserves adapter-provided %s framework results',
    async (status) => {
      const expected = {
        ...createFrameworkResult(htmlDocument),
        status,
        diagnostics: [
          {
            code: 'html-example-diagnostic',
            severity: 'error',
            message: 'Example diagnostic',
            source: 'html',
          },
        ],
      } satisfies FrameworkAnalysisResult

      const result = await analyzeDocument(
        htmlDocument,
        createFrameworkAdapter(() => expected),
      )

      expect(result.result).toEqual(expected)
      expect(result.result).not.toBe(expected)
    },
  )

  it('rejects unsupported styling languages without invoking the adapter', async () => {
    const analyze = vi.fn(createStylingResult)

    const result = await analyzeDocument(htmlDocument, createStylingAdapter(analyze))

    expect(analyze).not.toHaveBeenCalled()

    expect(result.result).toEqual({
      documentUri: htmlDocument.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'core-unsupported-language',
          severity: 'error',
          message: 'Adapter test-css does not support language: html',
          source: 'core',
        },
      ],
      rules: [],
      classDefinitions: [],
    })
  })

  it('rejects unsupported framework languages without invoking the adapter', async () => {
    const analyze = vi.fn(createFrameworkResult)

    const result = await analyzeDocument(cssDocument, createFrameworkAdapter(analyze))

    expect(analyze).not.toHaveBeenCalled()

    expect(result.result).toEqual({
      documentUri: cssDocument.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'core-unsupported-language',
          severity: 'error',
          message: 'Adapter test-html does not support language: css',
          source: 'core',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('rejects styling results for a different document URI', async () => {
    const adapter = createStylingAdapter((document) => ({
      ...createStylingResult(document),
      documentUri: 'file:///unexpected.css',
    }))

    const result = await analyzeDocument(cssDocument, adapter)

    expect(result.result).toEqual({
      documentUri: cssDocument.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'core-adapter-failed',
          severity: 'error',
          documentUri: cssDocument.uri,
          message: `Adapter returned findings for file:///unexpected.css instead of ${cssDocument.uri}`,
          source: 'core',
        },
      ],
      rules: [],
      classDefinitions: [],
    })
  })

  it('rejects framework results for a different document URI', async () => {
    const adapter = createFrameworkAdapter((document) => ({
      ...createFrameworkResult(document),
      documentUri: 'file:///unexpected.html',
    }))

    const result = await analyzeDocument(htmlDocument, adapter)

    expect(result.result).toEqual({
      documentUri: htmlDocument.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'core-adapter-failed',
          severity: 'error',
          documentUri: htmlDocument.uri,
          message: `Adapter returned findings for file:///unexpected.html instead of ${htmlDocument.uri}`,
          source: 'core',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('converts synchronous adapter exceptions into failed results', async () => {
    const adapter = createStylingAdapter(() => {
      throw new Error('Unexpected adapter failure')
    })

    const result = await analyzeDocument(cssDocument, adapter)

    expect(result.result.status).toBe('failed')

    expect(result.result.diagnostics).toEqual([
      {
        code: 'core-adapter-failed',
        severity: 'error',
        documentUri: cssDocument.uri,
        message: 'Unexpected adapter failure',
        source: 'core',
      },
    ])
  })

  it('converts asynchronous adapter rejections into failed results', async () => {
    const adapter = createFrameworkAdapter(() =>
      Promise.reject(new Error('Asynchronous adapter failure')),
    )

    const result = await analyzeDocument(htmlDocument, adapter)

    expect(result.result.status).toBe('failed')

    expect(result.result.diagnostics).toEqual([
      {
        code: 'core-adapter-failed',
        severity: 'error',
        documentUri: htmlDocument.uri,
        message: 'Asynchronous adapter failure',
        source: 'core',
      },
    ])
  })

  it('handles non-Error adapter exceptions', async () => {
    const adapter = createStylingAdapter(() => throwValue('Non-Error adapter failure'))

    const result = await analyzeDocument(cssDocument, adapter)

    expect(result.result.status).toBe('failed')

    expect(result.result.diagnostics).toEqual([
      {
        code: 'core-adapter-failed',
        severity: 'error',
        documentUri: cssDocument.uri,
        message: 'Non-Error adapter failure',
        source: 'core',
      },
    ])
  })
})
