import type { FrameworkAdapter, SourceDocument, StylingAdapter } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import {
  createAdapterRegistry,
  createProjectAnalyzer,
  createSourceDocumentIndex,
  createSourceLocationResolver,
  type ProjectAnalyzer,
} from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const markup = {
  uri: 'file:///index.html',
  languageId: 'html',
  content: 'card',
} satisfies SourceDocument

const stylesheet = {
  uri: 'file:///styles.css',
  languageId: 'css',
  content: 'card',
} satisfies SourceDocument

const unsupported = {
  uri: 'file:///styles.scss',
  languageId: 'scss',
  content: 'card',
} satisfies SourceDocument

function createFixture(documents: readonly SourceDocument[] = []) {
  const framework = {
    id: 'test-html',
    kind: 'framework',
    supportedLanguageIds: ['html', 'vue'],
    analyze: vi.fn<FrameworkAdapter['analyze']>((document) => createFrameworkResult(document)),
  } satisfies FrameworkAdapter

  const styling = {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: vi.fn<StylingAdapter['analyze']>((document) => createStylingResult(document)),
  } satisfies StylingAdapter

  const registry = createAdapterRegistry([framework, styling])
  const provider = createSourceDocumentIndex()

  for (const document of documents) {
    provider.register(document)
  }

  const analyzer = createProjectAnalyzer({ registry, provider })

  return { analyzer, registry, provider, framework, styling }
}

async function analyze(analyzer: ProjectAnalyzer) {
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Project analysis', () => {
  it('analyzes an empty project', async () => {
    const { analyzer, framework, styling } = createFixture()

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.documents).toEqual([])
    expect(result.embeddedStyles).toEqual([])
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.diagnostics).toEqual([])
    expect(result.findings.styleRules).toEqual([])
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toEqual([])
    expect(framework.analyze).not.toHaveBeenCalled()
    expect(styling.analyze).not.toHaveBeenCalled()
  })

  it('selects adapters and aggregates project findings', async () => {
    const { analyzer, framework, styling } = createFixture([markup, stylesheet])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.documents.map(({ adapterId }) => adapterId)).toEqual([framework.id, styling.id])
    expect(result.documents.map(({ document }) => document)).toEqual([markup, stylesheet])
    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.classes.relationships).toHaveLength(1)
    expect(result.findings.customProperties.definitions).toHaveLength(1)
    expect(result.findings.customProperties.references).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it('reports unsupported documents alongside successful analyses', async () => {
    const { analyzer } = createFixture([markup, unsupported])

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.documents).toHaveLength(1)
    expect(result.unsupportedDocuments).toEqual([unsupported])
    expect(result.diagnostics).toEqual([
      {
        code: 'core-unsupported-project-language',
        severity: 'warning',
        message: 'No analysis adapter supports language: scss',
        source: 'core',
        location: createSourceLocationResolver(unsupported)(0, 0),
      },
    ])
    expect(result.findings.classes.references).toHaveLength(1)
  })

  it('reports failure when no document language is supported', async () => {
    const { analyzer } = createFixture([unsupported])

    const result = await analyze(analyzer)

    expect(result.status).toBe('failed')
    expect(result.documents).toEqual([])
    expect(result.unsupportedDocuments).toEqual([unsupported])
    expect(result.diagnostics).toHaveLength(1)
  })

  it('preserves partial adapter results and diagnostics', async () => {
    const { analyzer, styling } = createFixture([stylesheet])

    styling.analyze.mockImplementationOnce((document) => ({
      ...createStylingResult(document, 'partial'),
      diagnostics: [
        {
          code: 'test-partial',
          severity: 'warning',
          message: 'Incomplete styling analysis',
          source: 'test-css',
        },
        {
          code: 'test-attributed',
          severity: 'warning',
          message: 'Explicit document attribution',
          source: 'test-css',
          documentUri: markup.uri,
        },
        {
          code: 'test-located',
          severity: 'warning',
          message: 'Explicit source location',
          source: 'test-css',
          location: createSourceLocationResolver(document)(0, 1),
        },
      ],
    }))

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.documents[0]?.result.status).toBe('partial')
    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.diagnostics).toEqual([
      {
        code: 'test-partial',
        severity: 'warning',
        message: 'Incomplete styling analysis',
        source: 'test-css',
        documentUri: stylesheet.uri,
      },
      {
        code: 'test-attributed',
        severity: 'warning',
        message: 'Explicit document attribution',
        source: 'test-css',
        documentUri: markup.uri,
      },
      {
        code: 'test-located',
        severity: 'warning',
        message: 'Explicit source location',
        source: 'test-css',
        location: createSourceLocationResolver(stylesheet)(0, 1),
      },
    ])

    expect(result.documents[0]?.result.diagnostics[0]?.documentUri).toBeUndefined()
    expect(result.diagnostics.every((diagnostic) => Object.isFrozen(diagnostic))).toBe(true)
  })

  it('excludes findings from failed analyses', async () => {
    const { analyzer, framework, styling } = createFixture([markup, stylesheet])

    framework.analyze.mockImplementationOnce((document) =>
      createFrameworkResult(document, 'failed'),
    )

    styling.analyze.mockImplementationOnce((document) => createStylingResult(document, 'failed'))

    const result = await analyze(analyzer)

    expect(result.status).toBe('failed')
    expect(result.documents).toHaveLength(2)
    expect(result.findings.styleRules).toEqual([])
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toEqual([])
    expect(result.findings.customProperties.definitions).toEqual([])
  })

  it('retains successful findings when another adapter fails', async () => {
    const { analyzer, styling } = createFixture([markup, stylesheet])

    styling.analyze.mockImplementationOnce(() => {
      throw new Error('Styling adapter failed')
    })

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-adapter-failed',
        severity: 'error',
        message: 'Styling adapter failed',
        documentUri: stylesheet.uri,
      },
    ])
  })

  it('reuses unchanged document analyses', async () => {
    const { analyzer, framework, styling } = createFixture([markup, stylesheet])

    const first = await analyze(analyzer)
    const second = await analyze(analyzer)

    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(second.documents[0]).toBe(first.documents[0])
    expect(second.documents[1]).toBe(first.documents[1])
    expect(second.findings).toEqual(first.findings)
  })

  it('reanalyzes only modified documents', async () => {
    const { analyzer, provider, framework, styling } = createFixture([markup, stylesheet])

    const first = await analyze(analyzer)

    provider.register({ ...stylesheet, content: 'button' })

    const second = await analyze(analyzer)

    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
    expect(second.documents[0]).toBe(first.documents[0])
    expect(second.documents[1]).not.toBe(first.documents[1])
    expect(second.findings.classes.definitions).toMatchObject([{ name: 'button' }])
    expect(second.findings.classes.relationships).toEqual([])
    expect(first.findings.classes.definitions).toMatchObject([{ name: 'card' }])
    expect(first.findings.classes.relationships).toHaveLength(1)
  })

  it('synchronizes added and removed documents', async () => {
    const { analyzer, provider, framework, styling } = createFixture([markup])

    await analyze(analyzer)

    provider.register(stylesheet)

    const added = await analyze(analyzer)

    expect(added.documents).toHaveLength(2)
    expect(added.findings.classes.relationships).toHaveLength(1)

    provider.remove(stylesheet.uri)

    const removed = await analyze(analyzer)

    expect(removed.documents).toHaveLength(1)
    expect(removed.findings.styleRules).toEqual([])
    expect(removed.findings.classes.definitions).toEqual([])
    expect(removed.findings.classes.relationships).toEqual([])
    expect(removed.findings.customProperties.definitions).toEqual([])
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('removes stale findings when a document becomes unsupported', async () => {
    const { analyzer, provider } = createFixture([stylesheet])

    await analyze(analyzer)

    provider.register({
      ...stylesheet,
      languageId: 'scss',
    })

    const result = await analyze(analyzer)

    expect(result.status).toBe('failed')
    expect(result.documents).toEqual([])
    expect(result.unsupportedDocuments).toHaveLength(1)
    expect(result.findings.styleRules).toEqual([])
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.customProperties.definitions).toEqual([])
  })

  it('retries failed document analyses', async () => {
    const { analyzer, styling } = createFixture([stylesheet])

    styling.analyze.mockImplementationOnce((document) => createStylingResult(document, 'failed'))

    expect((await analyze(analyzer)).status).toBe('failed')
    expect((await analyze(analyzer)).status).toBe('complete')
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('includes embedded stylesheet findings under the original document', async () => {
    const component: SourceDocument = {
      uri: 'file:///Card.vue',
      languageId: 'vue',
      content: 'card',
    }

    const { analyzer, framework } = createFixture([component])

    framework.analyze.mockImplementationOnce((document) => {
      const location = createSourceLocationResolver(document)(0, document.content.length)

      return {
        ...createFrameworkResult(document),
        styleBlocks: [
          {
            languageId: 'css',
            location,
            scopes: [{ kind: 'component', owner: location }],
          },
        ],
      }
    })

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.documents).toHaveLength(1)
    expect(result.embeddedStyles).toHaveLength(1)
    expect(result.embeddedStyles[0]?.result.documentUri).toBe(component.uri)
    expect(result.findings.classes.definitions).toMatchObject([
      {
        name: 'card',
        location: { uri: component.uri },
        scopes: [{ kind: 'component' }],
      },
    ])
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.embeddedStyleBlocks).toHaveLength(1)
    expect(result.findings.styleRules).toHaveLength(1)
  })

  it('consolidates unsupported embedded language diagnostics', async () => {
    const { analyzer, framework } = createFixture([markup])

    framework.analyze.mockImplementationOnce((document) => ({
      ...createFrameworkResult(document),
      styleBlocks: [
        {
          languageId: 'scss',
          location: createSourceLocationResolver(document)(0, 4),
          scopes: [{ kind: 'global' }],
        },
      ],
    }))

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.documents[0]?.result.status).toBe('complete')
    expect(result.embeddedStyles[0]?.result.status).toBe('failed')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-unsupported-embedded-language',
        severity: 'warning',
        location: { uri: markup.uri },
      },
    ])
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.styleRules).toEqual([])
  })

  it('supports contextual embedded styling adapter selection', async () => {
    const { registry, provider, framework, styling } = createFixture([markup])

    framework.analyze.mockImplementationOnce((document) => ({
      ...createFrameworkResult(document),
      styleBlocks: [
        {
          languageId: 'css',
          location: createSourceLocationResolver(document)(0, 4),
          scopes: [{ kind: 'global' }],
        },
      ],
    }))

    const contextual = {
      ...styling,
      id: 'contextual-css',
      analyze: vi.fn<StylingAdapter['analyze']>((document) => createStylingResult(document)),
    } satisfies StylingAdapter

    const selectEmbeddedStylingAdapter = vi.fn(() => contextual)

    const analyzer = createProjectAnalyzer({
      registry,
      provider,
      selectEmbeddedStylingAdapter,
    })

    const result = await analyze(analyzer)

    expect(result.embeddedStyles[0]?.adapterId).toBe(contextual.id)
    expect(selectEmbeddedStylingAdapter).toHaveBeenCalledTimes(1)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).not.toHaveBeenCalled()
  })

  it('rejects duplicate document identities', async () => {
    const { registry, framework } = createFixture()

    const analyzer = createProjectAnalyzer({
      registry,
      provider: {
        get: () => markup,
        list: () => [markup, { ...markup }],
      },
    })

    await expect(analyzer.analyze()).rejects.toThrow(
      `Duplicate project document URI: ${markup.uri}`,
    )

    expect(framework.analyze).not.toHaveBeenCalled()
  })

  it('rejects ambiguous adapter selection', async () => {
    const { provider, framework, styling } = createFixture([markup])

    const registry = createAdapterRegistry([
      framework,
      {
        ...styling,
        supportedLanguageIds: ['html'],
      },
    ])

    const analyzer = createProjectAnalyzer({ registry, provider })

    await expect(analyzer.analyze()).rejects.toThrow(
      'Ambiguous adapter selection for language: html',
    )

    expect(framework.analyze).not.toHaveBeenCalled()
    expect(styling.analyze).not.toHaveBeenCalled()
  })

  it('returns immutable document and diagnostic snapshots', async () => {
    const { analyzer } = createFixture([markup, unsupported])

    const result = await analyze(analyzer)

    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.documents)).toBe(true)
    expect(Object.isFrozen(result.documents[0]?.document)).toBe(true)
    expect(Object.isFrozen(result.embeddedStyles)).toBe(true)
    expect(Object.isFrozen(result.unsupportedDocuments)).toBe(true)
    expect(Object.isFrozen(result.unsupportedDocuments[0])).toBe(true)
    expect(Object.isFrozen(result.diagnostics)).toBe(true)
    expect(Object.isFrozen(result.diagnostics[0])).toBe(true)
    expect(Object.isFrozen(result.diagnostics[0]?.location?.range.start)).toBe(true)
  })

  it('supersedes older project runs after a document changes', async () => {
    const { analyzer, provider, styling } = createFixture([stylesheet])
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    styling.analyze.mockImplementationOnce((document) => {
      started.resolve(undefined)

      return deferred.promise.then(() => createStylingResult(document))
    })

    const older = analyzer.analyze()

    await started.promise

    provider.register({ ...stylesheet, content: 'button' })

    const newer = await analyze(analyzer)

    deferred.resolve(undefined)

    expect(await older).toEqual({ kind: 'superseded' })
    expect(newer.findings.classes.definitions).toMatchObject([{ name: 'button' }])

    const current = await analyze(analyzer)

    expect(current.documents[0]).toBe(newer.documents[0])
    expect(current.findings).toEqual(newer.findings)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('cancels pending analyses for removed project documents', async () => {
    const { analyzer, provider, styling } = createFixture([stylesheet])
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    styling.analyze.mockImplementationOnce((document) => {
      started.resolve(undefined)

      return deferred.promise.then(() => createStylingResult(document))
    })

    const older = analyzer.analyze()

    await started.promise

    provider.remove(stylesheet.uri)

    const newer = await analyze(analyzer)

    deferred.resolve(undefined)

    expect(await older).toEqual({ kind: 'superseded' })
    expect(newer.status).toBe('complete')
    expect(newer.documents).toEqual([])
    expect(newer.findings.styleRules).toEqual([])

    const current = await analyze(analyzer)

    expect(current.documents).toEqual([])
    expect(current.findings.classes.definitions).toEqual([])
    expect(current.findings.customProperties.definitions).toEqual([])
  })
})
