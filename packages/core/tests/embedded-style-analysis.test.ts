import type { EmbeddedStyleBlock, SourceDocument, StylingAdapter } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import { analyzeEmbeddedStyles } from '../src/embedded-style-analysis.js'
import { createAdapterRegistry, createSourceLocationResolver } from '../src/index.js'

function createFixture() {
  const document: SourceDocument = {
    uri: 'file:///Card.vue',
    languageId: 'vue',
    content: '<style>.card {}</style>\n<style lang="scss">.label {}</style>',
  }

  const resolve = createSourceLocationResolver(document)

  function createBlock(content: string, languageId: string): EmbeddedStyleBlock {
    const start = document.content.indexOf(content)

    return {
      languageId,
      location: resolve(start, start + content.length),
      scopes: [
        {
          kind: 'component',
          owner: resolve(0, document.content.length),
        },
      ],
    }
  }

  const analysis: Extract<DocumentAnalysis, { kind: 'framework' }> = {
    kind: 'framework',
    adapterId: 'vue',
    document,
    result: {
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [createBlock('.card {}', 'css'), createBlock('.label {}', 'scss')],
    },
  }

  return { document, analysis }
}

function createAdapter(id = 'css', languageId = 'css') {
  const analyze = vi.fn<StylingAdapter['analyze']>((document) => {
    const resolve = createSourceLocationResolver(document)
    const name = document.content.slice(1).split(' ')[0] ?? ''
    const location = resolve(0, name.length + 1)

    return {
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      rules: [],
      classDefinitions: [
        {
          name,
          location,
          selectorLocation: location,
          scopes: [{ kind: 'global' }],
          provenance: { kind: 'authored' },
        },
      ],
    }
  })

  const adapter = {
    id,
    kind: 'styling',
    supportedLanguageIds: [languageId],
    analyze,
  } satisfies StylingAdapter

  return adapter
}

describe('analyzeEmbeddedStyles', () => {
  it('selects contextual adapters using finding-level framework provenance', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()
    const scss = createAdapter('scss', 'scss')
    const contextual = createAdapter('angular-css')

    const composed = {
      ...analysis,
      adapterId: 'script',
      result: {
        ...analysis.result,
        styleBlocks: analysis.result.styleBlocks.map((block, index) =>
          index === 0 ? { ...block, frameworkId: 'angular' } : block,
        ),
      },
    }

    const selectStylingAdapter = vi.fn(
      (_document: SourceDocument, _block: EmbeddedStyleBlock, frameworkId: string) =>
        frameworkId === 'angular' ? contextual : undefined,
    )

    const results = await analyzeEmbeddedStyles(composed, {
      registry: createAdapterRegistry([css, scss]),
      selectStylingAdapter,
    })

    expect(selectStylingAdapter.mock.calls.map((call) => call[2])).toEqual(['angular', 'script'])
    expect(results.map(({ adapterId }) => adapterId)).toEqual(['angular-css', 'scss'])
    expect(results[0]?.block.frameworkId).toBe('angular')
    expect(results[1]?.block).not.toHaveProperty('frameworkId')
    expect(css.analyze).not.toHaveBeenCalled()
  })

  it('selects adapters using authored styling languages', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()
    const scss = createAdapter('scss', 'scss')

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css, scss]),
    })

    expect(results.map(({ adapterId }) => adapterId)).toEqual(['css', 'scss'])

    expect(css.analyze).toHaveBeenCalledWith(
      expect.objectContaining({
        languageId: 'css',
        content: '.card {}',
      }),
    )

    expect(scss.analyze).toHaveBeenCalledWith(
      expect.objectContaining({
        languageId: 'scss',
        content: '.label {}',
      }),
    )
  })

  it('projects findings into the original component', async () => {
    const { analysis, document } = createFixture()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([createAdapter()]),
    })

    const definition = results[0]?.result.classDefinitions[0]

    expect(results[0]?.result.documentUri).toBe(document.uri)
    expect(definition?.location).toEqual(createSourceLocationResolver(document)(7, 12))
    expect(definition?.scopes).toEqual(analysis.result.styleBlocks[0]?.scopes)
  })

  it('reports unsupported languages without falling back to CSS', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
    })

    expect(css.analyze).toHaveBeenCalledTimes(1)
    expect(results[1]?.adapterId).toBeNull()
    expect(results[1]?.block.languageId).toBe('scss')
    expect(results[1]?.result.status).toBe('failed')
    expect(results[1]?.result.diagnostics).toEqual([
      {
        code: 'core-unsupported-embedded-language',
        message: 'No styling adapter supports embedded language: scss',
        severity: 'warning',
        source: 'core',
        location: analysis.result.styleBlocks[1]?.location,
      },
    ])
  })

  it('supports contextual adapter overrides', async () => {
    const { analysis, document } = createFixture()
    const css = createAdapter()
    const contextual = createAdapter('vue-css')

    const selectStylingAdapter = vi.fn((_document: SourceDocument, block: EmbeddedStyleBlock) =>
      block.languageId === 'css' ? contextual : undefined,
    )

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
      selectStylingAdapter,
    })

    expect(selectStylingAdapter).toHaveBeenCalledWith(
      document,
      analysis.result.styleBlocks[0],
      'vue',
    )

    expect(results[0]?.adapterId).toBe('vue-css')
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(css.analyze).not.toHaveBeenCalled()
  })

  it('uses the registry when a contextual selector returns undefined', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
      selectStylingAdapter: () => undefined,
    })

    expect(results[0]?.adapterId).toBe('css')
    expect(css.analyze).toHaveBeenCalledTimes(1)
  })

  it('isolates adapter failures from sibling stylesheets', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()
    const scss = createAdapter('scss', 'scss')

    css.analyze.mockRejectedValue(new Error('Parser failure'))

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css, scss]),
    })

    expect(results.map(({ result }) => result.status)).toEqual(['failed', 'complete'])

    expect(results[0]?.result.diagnostics[0]).toMatchObject({
      code: 'core-adapter-failed',
      message: 'Parser failure',
      location: analysis.result.styleBlocks[0]?.location,
    })

    expect(results[1]?.result.classDefinitions[0]?.name).toBe('label')
  })

  it('rejects incompatible contextual adapters', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry(),
      selectStylingAdapter: () => css,
    })

    expect(results[0]?.result.status).toBe('complete')
    expect(results[1]?.result.status).toBe('failed')
    expect(results[1]?.result.diagnostics[0]?.code).toBe('core-unsupported-language')
    expect(css.analyze).toHaveBeenCalledTimes(1)
  })

  it('isolates contextual selection failures', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
      selectStylingAdapter: (_document, block) => {
        if (block.languageId === 'scss') {
          throw new Error('Selection failure')
        }

        return undefined
      },
    })

    expect(results[0]?.result.status).toBe('complete')
    expect(results[1]?.result.diagnostics[0]).toMatchObject({
      code: 'core-embedded-analysis-failed',
      message: 'Selection failure',
    })
  })

  it('normalizes non-Error selection failures without affecting sibling stylesheets', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
      selectStylingAdapter: (_document, block) => {
        if (block.languageId === 'scss') {
          throw 'Selection failure'
        }

        return undefined
      },
    })

    expect(results.map(({ result }) => result.status)).toEqual(['complete', 'failed'])
    expect(results[1]?.result.diagnostics[0]).toMatchObject({
      code: 'core-embedded-analysis-failed',
      message: 'Selection failure',
      severity: 'error',
      location: analysis.result.styleBlocks[1]?.location,
    })
    expect(css.analyze).toHaveBeenCalledTimes(1)
  })

  it('rejects embedded ranges belonging to another document', async () => {
    const { analysis } = createFixture()
    const block = analysis.result.styleBlocks[0]
    const css = createAdapter()

    if (!block) {
      throw new Error('Expected an embedded style block')
    }

    const results = await analyzeEmbeddedStyles(
      {
        ...analysis,
        result: {
          ...analysis.result,
          styleBlocks: [
            {
              ...block,
              location: {
                ...block.location,
                uri: 'file:///Other.vue',
              },
            },
          ],
        },
      },
      { registry: createAdapterRegistry([css]) },
    )

    expect(results[0]?.result.status).toBe('failed')
    expect(results[0]?.result.diagnostics[0]?.code).toBe('core-embedded-analysis-failed')
    expect(css.analyze).not.toHaveBeenCalled()
  })

  it('preserves authored block order during asynchronous analysis', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()
    const scss = createAdapter('scss', 'scss')
    const analyzeCss = css.analyze.getMockImplementation()

    if (!analyzeCss) {
      throw new Error('Expected CSS adapter implementation')
    }

    css.analyze.mockImplementation(async (document) => {
      await Promise.resolve()
      return analyzeCss(document)
    })

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css, scss]),
    })

    expect(results.map(({ block }) => block.languageId)).toEqual(['css', 'scss'])
  })

  it('skips embedded analysis when framework analysis failed', async () => {
    const { analysis } = createFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(
      {
        ...analysis,
        result: {
          ...analysis.result,
          status: 'failed',
        },
      },
      { registry: createAdapterRegistry([css]) },
    )

    expect(results).toEqual([])
    expect(css.analyze).not.toHaveBeenCalled()
  })

  it('returns an empty collection for documents without style blocks', async () => {
    const { analysis } = createFixture()

    const results = await analyzeEmbeddedStyles(
      {
        ...analysis,
        result: {
          ...analysis.result,
          styleBlocks: [],
        },
      },
      { registry: createAdapterRegistry() },
    )

    expect(results).toEqual([])
    expect(Object.isFrozen(results)).toBe(true)
  })

  it('returns immutable analysis results', async () => {
    const { analysis } = createFixture()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([createAdapter()]),
    })

    expect(Object.isFrozen(results)).toBe(true)
    expect(Object.isFrozen(results[0])).toBe(true)
    expect(Object.isFrozen(results[0]?.result)).toBe(true)
    expect(Object.isFrozen(results[0]?.result.classDefinitions)).toBe(true)
  })
})

describe('Decoded embedded stylesheet analysis', () => {
  function createMappedFixture(
    authored = String.raw`.c\u0061rd {}`,
    mappedContent: NonNullable<EmbeddedStyleBlock['mappedContent']> = {
      value: '.card {}',
      ranges: [
        { startOffset: 0, endOffset: 1 },
        { startOffset: 1, endOffset: 2 },
        { startOffset: 2, endOffset: 8 },
        { startOffset: 8, endOffset: 9 },
        { startOffset: 9, endOffset: 10 },
        { startOffset: 10, endOffset: 11 },
        { startOffset: 11, endOffset: 12 },
        { startOffset: 12, endOffset: 13 },
      ],
    },
  ) {
    const prefix = '@Component({ styles: ["'
    const document: SourceDocument = {
      uri: 'file:///card.component.ts',
      languageId: 'typescript',
      content: prefix + authored + '"] })\nclass Card {}',
    }

    const resolve = createSourceLocationResolver(document)
    const component = resolve(0, document.content.length)

    const block: EmbeddedStyleBlock = {
      languageId: 'css',
      location: resolve(prefix.length, prefix.length + authored.length),
      component,
      mappedContent,
      scopes: [{ kind: 'unknown' }],
    }

    const analysis: Extract<DocumentAnalysis, { kind: 'framework' }> = {
      kind: 'framework',
      adapterId: 'angular',
      document,
      result: {
        documentUri: document.uri,
        status: 'complete',
        diagnostics: [],
        classReferences: [],
        styleBlocks: [block],
      },
    }

    return {
      document,
      analysis,
      block,
      component,
      original: (start: number, end: number) => resolve(prefix.length + start, prefix.length + end),
    }
  }

  it('analyzes decoded content and projects findings into authored source', async () => {
    const { analysis, document, original } = createMappedFixture()
    const css = createAdapter()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
    })

    expect(css.analyze).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        languageId: 'css',
        content: '.card {}',
      }),
    )

    expect(results[0]?.result.status).toBe('complete')
    expect(results[0]?.result.documentUri).toBe(document.uri)

    const definition = results[0]?.result.classDefinitions[0]

    expect(definition?.name).toBe('card')
    expect(definition?.location).toEqual(original(0, 10))
    expect(definition?.selectorLocation).toEqual(original(0, 10))

    expect(
      document.content.slice(
        definition?.location.range.start.offset,
        definition?.location.range.end.offset,
      ),
    ).toBe(String.raw`.c\u0061rd`)
  })

  it('preserves component ownership independently of styling scope', async () => {
    const { analysis, component, block } = createMappedFixture()

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([createAdapter()]),
    })

    expect(results[0]?.block.component).toEqual(component)
    expect(results[0]?.block.mappedContent).toEqual(block.mappedContent)
    expect(results[0]?.result.classDefinitions[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })

  it('projects diagnostic locations and related locations', async () => {
    const { analysis, original } = createMappedFixture()
    const css = createAdapter()

    css.analyze.mockImplementation((document) => {
      const resolve = createSourceLocationResolver(document)

      return {
        documentUri: document.uri,
        status: 'partial',
        diagnostics: [
          {
            code: 'example-warning',
            severity: 'warning',
            message: 'Example warning',
            source: 'css',
            location: resolve(2, 3),
            relatedLocations: [resolve(3, 5)],
          },
        ],
        rules: [],
        classDefinitions: [],
      }
    })

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
    })

    expect(results[0]?.result.status).toBe('partial')
    expect(results[0]?.result.diagnostics).toEqual([
      {
        code: 'example-warning',
        severity: 'warning',
        message: 'Example warning',
        source: 'css',
        location: original(2, 8),
        relatedLocations: [original(8, 10)],
      },
    ])
  })

  it('passes empty decoded content to the styling adapter', async () => {
    const { analysis } = createMappedFixture('\\\n', {
      value: '',
      ranges: [],
    })

    const css = createAdapter()

    css.analyze.mockImplementation((document) => ({
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      rules: [],
      classDefinitions: [],
    }))

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([css]),
    })

    expect(css.analyze).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ content: '' }))

    expect(results[0]?.result.status).toBe('complete')
    expect(results[0]?.result.classDefinitions).toEqual([])
  })

  it('reports malformed mappings without exposing incorrect findings', async () => {
    const { analysis, block } = createMappedFixture('a', {
      value: '.card {}',
      ranges: [],
    })

    const results = await analyzeEmbeddedStyles(analysis, {
      registry: createAdapterRegistry([createAdapter()]),
    })

    expect(results[0]?.result.status).toBe('failed')
    expect(results[0]?.result.rules).toEqual([])
    expect(results[0]?.result.classDefinitions).toEqual([])
    expect(results[0]?.result.diagnostics).toEqual([
      {
        code: 'core-embedded-analysis-failed',
        severity: 'error',
        message: 'Decoded source mapping length does not match the fragment',
        source: 'core',
        location: block.location,
      },
    ])
  })
})
