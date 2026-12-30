import type {
  ExternalTemplateAnalyzer,
  FrameworkAdapter,
  SourceDocument,
  StylingAdapter,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import {
  createAdapterRegistry,
  createProjectAnalyzer,
  createSourceDocumentIndex,
  createSourceLocationResolver,
  type ExternalStylingAdapterSelector,
  type ImportedStylingAdapterSelector,
  type ProjectAnalyzer,
  type ResourceAcquirer,
} from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const root = 'file:///project/'

const component: SourceDocument = {
  uri: `${root}Card.vue`,
  languageId: 'vue',
  content: './shared.css',
}

const stylesheet: SourceDocument = {
  uri: `${root}shared.css`,
  languageId: 'css',
  content: 'card',
}

const tokens: SourceDocument = {
  uri: `${root}tokens.css`,
  languageId: 'css',
  content: 'tokens',
}

function createFixture(
  documents: readonly SourceDocument[],
  enableResolution = true,
  selectExternalStylingAdapter?: ExternalStylingAdapterSelector,
  selectImportedStylingAdapter?: ImportedStylingAdapterSelector,
  standaloneTemplateAdapter?: FrameworkAdapter,
  acquireResource?: ResourceAcquirer,
) {
  const framework = {
    id: 'test-vue',
    kind: 'framework',
    supportedLanguageIds: ['vue'],
    analyze: vi.fn<FrameworkAdapter['analyze']>((document) => {
      const location = createSourceLocationResolver(document)(0, document.content.length)

      if (document.content.endsWith('.html')) {
        return {
          ...createFrameworkResult(document),
          classReferences: [],
          externalTemplateReferences: [
            {
              specifier: document.content,
              location,
              specifierLocation: location,
              component: location,
            },
          ],
        }
      }

      return {
        ...createFrameworkResult(document),
        externalStyleReferences: [
          {
            specifier: document.content,
            location,
            specifierLocation: location,
            scopes: [{ kind: 'component', owner: location }],
          },
        ],
      }
    }),
    externalTemplates: {
      supportedLanguageIds: ['html'],
      analyze: vi.fn<ExternalTemplateAnalyzer['analyze']>((document, reference) => ({
        documentUri: document.uri,
        status: 'complete',
        diagnostics: [],
        classReferences: createFrameworkResult(document).classReferences.map((classReference) => ({
          ...classReference,
          component: reference.component,
        })),
        elements: [],
      })),
    },
  } satisfies FrameworkAdapter

  const styling = {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: vi.fn<StylingAdapter['analyze']>((document) => {
      const location = createSourceLocationResolver(document)(0, document.content.length)

      return {
        ...createStylingResult(document),
        imports: document.content.startsWith('./')
          ? [
              {
                specifier: document.content,
                location,
                specifierLocation: location,
                placement: 'leading',
              },
            ]
          : [],
      }
    }),
  } satisfies StylingAdapter

  const provider = createSourceDocumentIndex()

  for (const document of documents) {
    provider.register(document)
  }

  const resolveSpecifier = vi.fn((specifier: string) =>
    specifier.startsWith('./')
      ? { kind: 'resolved' as const, uri: `${root}${specifier.slice(2)}` }
      : { kind: 'unsupported' as const },
  )

  const analyzer = createProjectAnalyzer({
    registry: createAdapterRegistry([
      framework,
      styling,
      ...(standaloneTemplateAdapter ? [standaloneTemplateAdapter] : []),
    ]),
    provider,
    ...(enableResolution ? { resolveSpecifier } : {}),
    ...(acquireResource ? { acquireResource } : {}),
    ...(selectExternalStylingAdapter ? { selectExternalStylingAdapter } : {}),
    ...(selectImportedStylingAdapter ? { selectImportedStylingAdapter } : {}),
  })

  return {
    analyzer,
    provider,
    framework,
    styling,
    resolveSpecifier,
  }
}

async function analyze(analyzer: ProjectAnalyzer) {
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Project resource exclusion policy', () => {
  it.each([true, false])('preserves provider exclusion metadata: %s', async (excluded) => {
    const fixture = createFixture([component])
    const isExcluded = vi.fn(() => excluded)

    const analyzer = createProjectAnalyzer({
      registry: createAdapterRegistry([fixture.framework, fixture.styling]),
      provider: {
        get: fixture.provider.get,
        list: fixture.provider.list,
        isExcluded,
      },
      resolveSpecifier: fixture.resolveSpecifier,
    })

    const result = await analyze(analyzer)
    const kind = excluded ? 'excluded' : 'missing'

    expect(result.status).toBe('partial')
    expect(result.resourceRelationships).toHaveLength(1)
    expect(result.resourceRelationships[0]?.target).toEqual({
      kind,
      uri: stylesheet.uri,
    })
    expect(result.diagnostics).toMatchObject([{ code: `core-resource-${kind}` }])
    expect(result.externalStyles).toEqual([])
    expect(result.importedStyles).toEqual([])
    expect(result.sourceDocuments).toEqual([component])
    expect(isExcluded).toHaveBeenCalledExactlyOnceWith(stylesheet.uri)
    expect(fixture.styling.analyze).not.toHaveBeenCalled()
  })

  it('reflects exclusion policy changes without modifying previous snapshots', async () => {
    const fixture = createFixture([component])
    const isExcluded = vi.fn(() => true)

    const analyzer = createProjectAnalyzer({
      registry: createAdapterRegistry([fixture.framework, fixture.styling]),
      provider: {
        get: fixture.provider.get,
        list: fixture.provider.list,
        isExcluded,
      },
      resolveSpecifier: fixture.resolveSpecifier,
    })

    const excluded = await analyze(analyzer)

    isExcluded.mockReturnValue(false)

    const missing = await analyze(analyzer)

    expect(missing.resourceRelationships[0]?.target).toEqual({
      kind: 'missing',
      uri: stylesheet.uri,
    })
    expect(missing.diagnostics).toMatchObject([{ code: 'core-resource-missing' }])

    fixture.provider.register(stylesheet)
    isExcluded.mockReturnValue(true)
    isExcluded.mockClear()

    const resolved = await analyze(analyzer)

    expect(resolved.status).toBe('complete')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.resourceRelationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: stylesheet.uri,
    })
    expect(resolved.externalStyles).toHaveLength(1)
    expect(isExcluded).not.toHaveBeenCalled()

    expect(excluded.resourceRelationships[0]?.target).toEqual({
      kind: 'excluded',
      uri: stylesheet.uri,
    })
    expect(excluded.diagnostics).toMatchObject([{ code: 'core-resource-excluded' }])
    expect(excluded.externalStyles).toEqual([])
    expect(missing.externalStyles).toEqual([])
    expect(missing.resourceRelationships[0]?.target.kind).toBe('missing')

    expect(fixture.framework.analyze).toHaveBeenCalledTimes(1)
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(1)
  })
})

describe('Project resource analysis', () => {
  it('exposes resolved resource relationships', async () => {
    const { analyzer } = createFixture([component, stylesheet])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: component.uri,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: './shared.css',
            scopes: [{ kind: 'component' }],
          },
        },
        target: {
          kind: 'resolved',
          uri: stylesheet.uri,
        },
      },
    ])
    expect(result.findings.styleRules).toHaveLength(1)
  })

  it('reports unsupported references without a resolver', async () => {
    const { analyzer, resolveSpecifier } = createFixture([component, stylesheet], false)

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.resourceRelationships[0]?.target).toEqual({
      kind: 'unsupported',
    })
    expect(result.diagnostics).toMatchObject([{ code: 'core-resource-unsupported' }])
    expect(resolveSpecifier).not.toHaveBeenCalled()
  })

  it('resolves newly added resources without reanalyzing consumers', async () => {
    const { analyzer, provider, framework, styling } = createFixture([component])

    const missing = await analyze(analyzer)

    expect(missing.status).toBe('partial')
    expect(missing.resourceRelationships[0]?.target).toEqual({
      kind: 'missing',
      uri: stylesheet.uri,
    })

    provider.register(stylesheet)

    const resolved = await analyze(analyzer)

    expect(resolved.status).toBe('complete')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.resourceRelationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: stylesheet.uri,
    })
    expect(resolved.documents[0]).toBe(missing.documents[0])
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)

    expect(missing.resourceRelationships[0]?.target.kind).toBe('missing')
  })

  it('updates relationships when resources are removed', async () => {
    const { analyzer, provider, framework } = createFixture([component, stylesheet])

    const first = await analyze(analyzer)

    provider.remove(stylesheet.uri)

    const second = await analyze(analyzer)

    expect(second.status).toBe('partial')
    expect(second.resourceRelationships[0]?.target).toEqual({
      kind: 'missing',
      uri: stylesheet.uri,
    })
    expect(second.findings.styleRules).toEqual([])
    expect(second.documents[0]).toBe(first.documents[0])
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(first.resourceRelationships[0]?.target.kind).toBe('resolved')
  })

  it('updates relationships when consumers change references', async () => {
    const { analyzer, provider, framework, styling } = createFixture([
      component,
      stylesheet,
      tokens,
    ])

    await analyze(analyzer)

    provider.register({
      ...component,
      content: './tokens.css',
    })

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.resourceRelationships).toHaveLength(1)
    expect(result.resourceRelationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: tokens.uri,
    })
    expect(framework.analyze).toHaveBeenCalledTimes(2)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('reports cycles and recovers when a dependency changes', async () => {
    const { analyzer, provider, framework, styling } = createFixture([
      component,
      {
        ...stylesheet,
        content: './tokens.css',
      },
      {
        ...tokens,
        content: './shared.css',
      },
    ])

    const cyclic = await analyze(analyzer)

    expect(cyclic.status).toBe('partial')
    expect(cyclic.resourceRelationships).toHaveLength(3)
    expect(cyclic.resourceRelationships.every(({ target }) => target.kind === 'resolved')).toBe(
      true,
    )
    expect(cyclic.diagnostics).toMatchObject([
      {
        code: 'core-resource-cycle',
        location: { uri: tokens.uri },
        relatedLocations: [{ uri: stylesheet.uri }],
      },
      {
        code: 'core-contextual-import-cycle',
        severity: 'warning',
        source: 'core',
        location: { uri: 'file:///project/tokens.css' },
      },
    ])
    expect(cyclic.findings.styleRules).toHaveLength(2)

    provider.register(tokens)

    const recovered = await analyze(analyzer)

    expect(recovered.status).toBe('complete')
    expect(recovered.diagnostics).toEqual([])
    expect(recovered.resourceRelationships).toHaveLength(2)
    expect(recovered.findings.styleRules).toHaveLength(2)
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(3)
    expect(cyclic.diagnostics[0]?.code).toBe('core-resource-cycle')
  })

  it('resolves against the captured project snapshot', async () => {
    const { analyzer, provider, framework } = createFixture([component, stylesheet])

    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()
    const originalAnalyze = framework.analyze.getMockImplementation()

    if (!originalAnalyze) {
      throw new Error('Expected framework adapter implementation')
    }

    framework.analyze.mockImplementationOnce(async (document) => {
      started.resolve(undefined)

      await deferred.promise

      return originalAnalyze(document)
    })

    const pending = analyzer.analyze()

    await started.promise

    provider.remove(stylesheet.uri)

    deferred.resolve(undefined)

    const update = await pending

    expect(update.kind).toBe('updated')

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    expect(update.result.status).toBe('complete')
    expect(update.result.resourceRelationships[0]?.target.kind).toBe('resolved')

    const current = await analyze(analyzer)

    expect(current.status).toBe('partial')
    expect(current.resourceRelationships[0]?.target.kind).toBe('missing')
  })
})

describe('Authored stylesheet acquisition limitations', () => {
  it('does not acquire restricted external stylesheets', async () => {
    const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
      kind: 'acquired',
      document: stylesheet,
    }))

    const { analyzer, framework, resolveSpecifier } = createFixture(
      [component],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    const location = createSourceLocationResolver(component)(0, component.content.length)

    framework.analyze.mockImplementationOnce((document) => ({
      ...createFrameworkResult(document),
      externalStyleReferences: [
        {
          specifier: document.content,
          location,
          specifierLocation: location,
          scopes: [],
          resolutionLimitation: {
            reason: 'Authored stylesheet resolution is unsupported.',
            location,
          },
        },
      ],
    }))

    const result = await analyze(analyzer)

    expect(acquireResource).not.toHaveBeenCalled()
    expect(resolveSpecifier).not.toHaveBeenCalled()
    expect(result.sourceDocuments).toEqual([component])
    expect(result.externalStyles).toEqual([])
    expect(result.resourceRelationships.map(({ target }) => target)).toEqual([
      { kind: 'unsupported' },
    ])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-resource-unsupported',
        location,
      },
    ])
  })

  it.each([true, false])(
    'preserves acquisition eligibility with restricted occurrence first: %s',
    async (restrictedFirst) => {
      const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
        kind: 'acquired',
        document: stylesheet,
      }))

      const importer: SourceDocument = {
        ...component,
        content: './shared.css ./shared.css',
      }

      const { analyzer, framework, resolveSpecifier } = createFixture(
        [importer],
        true,
        undefined,
        undefined,
        undefined,
        acquireResource,
      )

      const locate = createSourceLocationResolver(importer)

      const references = [locate(0, 12), locate(13, 25)].map((location, index) => ({
        specifier: './shared.css',
        location,
        specifierLocation: location,
        scopes: [],
        ...((index === 0) === restrictedFirst
          ? {
              resolutionLimitation: {
                reason: 'Authored stylesheet resolution is unsupported.',
                location,
              },
            }
          : {}),
      }))

      framework.analyze.mockImplementationOnce((document) => ({
        ...createFrameworkResult(document),
        externalStyleReferences: references,
      }))

      const result = await analyze(analyzer)

      const resolved = {
        kind: 'resolved',
        uri: stylesheet.uri,
      }
      const unsupported = { kind: 'unsupported' }

      expect(acquireResource).toHaveBeenCalledExactlyOnceWith(importer, './shared.css')
      expect(resolveSpecifier).not.toHaveBeenCalled()
      expect(result.sourceDocuments).toEqual([importer, stylesheet])
      expect(result.resourceRelationships.map(({ target }) => target)).toEqual(
        restrictedFirst ? [unsupported, resolved] : [resolved, unsupported],
      )
      expect(result.externalStyles).toHaveLength(1)
      expect(result.externalStyles[0]?.reference.location).toEqual(
        references[restrictedFirst ? 1 : 0]?.location,
      )
      expect(result.status).toBe('partial')
    },
  )

  it('allows acquisition when only applicability is limited', async () => {
    const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
      kind: 'acquired',
      document: stylesheet,
    }))

    const { analyzer, framework } = createFixture(
      [component],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    const location = createSourceLocationResolver(component)(0, component.content.length)

    framework.analyze.mockImplementationOnce((document) => ({
      ...createFrameworkResult(document),
      externalStyleReferences: [
        {
          specifier: document.content,
          location,
          specifierLocation: location,
          scopes: [],
          applicability: {
            conditions: [],
            limitations: [
              {
                kind: 'disabled',
                reason: 'Authored stylesheet is disabled.',
                location,
              },
            ],
          },
        },
      ],
    }))

    const result = await analyze(analyzer)

    expect(acquireResource).toHaveBeenCalledExactlyOnceWith(component, './shared.css')
    expect(result.resourceRelationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: stylesheet.uri,
    })
    expect(result.externalStyles).toHaveLength(1)
    expect(result.externalStyles[0]?.reference.applicability).toMatchObject({
      limitations: [{ kind: 'disabled' }],
    })
  })
})

describe('Project external stylesheet analysis', () => {
  it('exposes contextual findings without duplicating authored definitions', async () => {
    const { analyzer, styling } = createFixture([component, stylesheet])

    const result = await analyze(analyzer)

    expect(result.externalStyles).toHaveLength(1)
    expect(result.externalStyles[0]).toMatchObject({
      importerUri: component.uri,
      targetUri: stylesheet.uri,
      adapterId: styling.id,
      result: {
        documentUri: stylesheet.uri,
        status: 'complete',
      },
    })
    expect(result.externalStyles[0]?.result.rules[0]?.scopes).toMatchObject([
      {
        kind: 'component',
        owner: { uri: component.uri },
      },
    ])
    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.findings.styleRules[0]?.scopes).toEqual([{ kind: 'global' }])
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('preserves independent contexts for shared external stylesheets', async () => {
    const badge = {
      ...component,
      uri: `${root}Badge.vue`,
    }

    const { analyzer, styling } = createFixture([component, badge, stylesheet])

    const result = await analyze(analyzer)

    expect(result.externalStyles).toHaveLength(2)
    expect(result.externalStyles.map(({ result }) => result.rules[0]?.scopes)).toMatchObject([
      [{ kind: 'component', owner: { uri: component.uri } }],
      [{ kind: 'component', owner: { uri: badge.uri } }],
    ])
    expect(result.findings.styleRules).toHaveLength(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('reuses unchanged standalone analysis across project runs', async () => {
    const { analyzer, framework, styling } = createFixture([component, stylesheet])

    const first = await analyze(analyzer)
    const second = await analyze(analyzer)

    expect(second.externalStyles).toEqual(first.externalStyles)
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('updates contextual findings when the stylesheet changes', async () => {
    const { analyzer, provider, framework, styling } = createFixture([component, stylesheet])

    const first = await analyze(analyzer)

    provider.register({
      ...stylesheet,
      content: 'badge',
    })

    const second = await analyze(analyzer)

    expect(first.externalStyles[0]?.result.classDefinitions[0]?.name).toBe('card')
    expect(second.externalStyles[0]?.result.classDefinitions[0]?.name).toBe('badge')
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('removes contextual findings when a resource disappears', async () => {
    const { analyzer, provider } = createFixture([component, stylesheet])

    const first = await analyze(analyzer)

    provider.remove(stylesheet.uri)

    const second = await analyze(analyzer)

    expect(first.externalStyles).toHaveLength(1)
    expect(second.externalStyles).toEqual([])
    expect(second.status).toBe('partial')
    expect(second.resourceRelationships[0]?.target.kind).toBe('missing')
  })

  it('uses the consumer-provided contextual adapter', async () => {
    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn((document: SourceDocument) => createStylingResult(document)),
    } satisfies StylingAdapter

    const selector = vi.fn(() => contextual)

    const { analyzer, styling } = createFixture([component, stylesheet], true, selector)

    const result = await analyze(analyzer)

    expect(result.externalStyles[0]?.adapterId).toBe(contextual.id)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(selector).toHaveBeenCalledTimes(1)
  })

  it('includes contextual failures in project status and diagnostics', async () => {
    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn(() => {
        throw new Error('Contextual analysis failed')
      }),
    } satisfies StylingAdapter

    const { analyzer } = createFixture([component, stylesheet], true, () => contextual)

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.externalStyles[0]?.result.status).toBe('failed')
    expect(result.resourceRelationships[0]?.target.kind).toBe('resolved')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-adapter-failed',
        location: { uri: component.uri },
      },
    ])
    expect(result.findings.styleRules).toHaveLength(1)
  })

  it('supersedes outdated contextual analysis after resource removal', async () => {
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn(async (document: SourceDocument) => {
        started.resolve(undefined)

        await deferred.promise

        return createStylingResult(document)
      }),
    } satisfies StylingAdapter

    const { analyzer, provider } = createFixture([component, stylesheet], true, () => contextual)

    const pending = analyzer.analyze()

    await started.promise

    provider.remove(stylesheet.uri)

    const current = await analyze(analyzer)

    deferred.resolve(undefined)

    expect(await pending).toEqual({ kind: 'superseded' })
    expect(current.externalStyles).toEqual([])
    expect(current.status).toBe('partial')
    expect(current.resourceRelationships[0]?.target.kind).toBe('missing')
  })
})

describe('Project imported stylesheet analysis', () => {
  const importingStylesheet: SourceDocument = {
    ...stylesheet,
    content: './tokens.css',
  }

  it('exposes imported styles with original ownership and source locations', async () => {
    const { analyzer, styling } = createFixture([component, importingStylesheet, tokens])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.externalStyles).toHaveLength(1)
    expect(result.importedStyles).toHaveLength(1)
    expect(result.importedStyles[0]).toMatchObject({
      origin: {
        kind: 'external',
        importerUri: component.uri,
      },
      importChain: [
        {
          importerUri: stylesheet.uri,
          reference: {
            specifier: './tokens.css',
            location: { uri: stylesheet.uri },
          },
          targetUri: tokens.uri,
        },
      ],
      targetUri: tokens.uri,
      adapterId: styling.id,
      result: {
        documentUri: tokens.uri,
        status: 'complete',
      },
    })
    expect(result.importedStyles[0]?.result.rules[0]?.scopes).toMatchObject([
      { kind: 'component', owner: { uri: component.uri } },
    ])
    expect(result.findings.styleRules).toHaveLength(2)
    expect(result.findings.classes.definitions).toHaveLength(2)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('preserves independent imported stylesheet contexts', async () => {
    const badge = {
      ...component,
      uri: `${root}Badge.vue`,
    }

    const { analyzer, styling } = createFixture([component, badge, importingStylesheet, tokens])

    const result = await analyze(analyzer)

    expect(result.importedStyles).toHaveLength(2)
    expect(result.importedStyles.map(({ result }) => result.rules[0]?.scopes)).toMatchObject([
      [{ kind: 'component', owner: { uri: component.uri } }],
      [{ kind: 'component', owner: { uri: badge.uri } }],
    ])
    expect(result.findings.styleRules).toHaveLength(2)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('reuses unchanged imported stylesheet analysis across runs', async () => {
    const { analyzer, framework, styling } = createFixture([component, importingStylesheet, tokens])

    const first = await analyze(analyzer)
    const second = await analyze(analyzer)

    expect(second.importedStyles).toEqual(first.importedStyles)
    expect(second.documents[2]).toBe(first.documents[2])
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('updates imported findings when transitive dependencies change', async () => {
    const { analyzer, provider, framework, styling } = createFixture([
      component,
      importingStylesheet,
      tokens,
    ])

    const first = await analyze(analyzer)

    provider.register({
      ...tokens,
      content: 'theme',
    })

    const second = await analyze(analyzer)

    expect(first.importedStyles[0]?.result.classDefinitions[0]?.name).toBe('tokens')
    expect(second.importedStyles[0]?.result.classDefinitions[0]?.name).toBe('theme')
    expect(second.documents[0]).toBe(first.documents[0])
    expect(second.documents[1]).toBe(first.documents[1])
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(3)
  })

  it('removes and restores imported findings as dependencies change', async () => {
    const { analyzer, provider, framework, styling } = createFixture([
      component,
      importingStylesheet,
      tokens,
    ])

    const first = await analyze(analyzer)

    provider.remove(tokens.uri)

    const missing = await analyze(analyzer)

    expect(missing.status).toBe('partial')
    expect(missing.importedStyles).toEqual([])
    expect(missing.externalStyles).toHaveLength(1)
    expect(missing.diagnostics.map(({ code }) => code)).toEqual([
      'core-resource-missing',
      'core-contextual-import-missing',
    ])
    expect(missing.findings.styleRules).toHaveLength(1)

    provider.register(tokens)

    const recovered = await analyze(analyzer)

    expect(recovered.status).toBe('complete')
    expect(recovered.diagnostics).toEqual([])
    expect(recovered.importedStyles).toEqual(first.importedStyles)
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(3)
  })

  it('shares contextual execution between external and imported stylesheets', async () => {
    const badge = {
      ...component,
      uri: `${root}Badge.vue`,
      content: './tokens.css',
    }

    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn((document: SourceDocument) => createStylingResult(document)),
    } satisfies StylingAdapter

    const { analyzer, styling } = createFixture(
      [component, badge, importingStylesheet, tokens],
      true,
      (_importer, _reference, target) => (target.uri === tokens.uri ? contextual : undefined),
      () => contextual,
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.externalStyles).toHaveLength(2)
    expect(result.importedStyles).toHaveLength(1)
    expect(result.externalStyles[1]?.adapterId).toBe(contextual.id)
    expect(result.importedStyles[0]?.adapterId).toBe(contextual.id)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(contextual.analyze).toHaveBeenCalledWith(tokens)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('includes imported analysis failures in project status', async () => {
    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn(() => {
        throw new Error('Imported stylesheet analysis failed')
      }),
    } satisfies StylingAdapter

    const { analyzer } = createFixture(
      [component, importingStylesheet, tokens],
      true,
      undefined,
      () => contextual,
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.externalStyles[0]?.result.status).toBe('complete')
    expect(result.importedStyles[0]?.result.status).toBe('failed')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-adapter-failed',
        location: { uri: stylesheet.uri },
      },
    ])
    expect(result.findings.styleRules).toHaveLength(2)
  })

  it('supersedes pending imported analysis when a dependency disappears', async () => {
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn(async (document: SourceDocument) => {
        started.resolve(undefined)

        await deferred.promise

        return createStylingResult(document)
      }),
    } satisfies StylingAdapter

    const { analyzer, provider } = createFixture(
      [component, importingStylesheet, tokens],
      true,
      undefined,
      () => contextual,
    )

    const pending = analyzer.analyze()

    await started.promise

    provider.remove(tokens.uri)

    const current = await analyze(analyzer)

    deferred.resolve(undefined)

    expect(await pending).toEqual({ kind: 'superseded' })
    expect(current.status).toBe('partial')
    expect(current.importedStyles).toEqual([])
    expect(current.externalStyles).toHaveLength(1)
    expect(current.findings.styleRules).toHaveLength(1)
  })
})

describe('Project embedded stylesheet imports', () => {
  it.each([true, false])(
    'preserves authored findings for restricted embedded imports with indexed target: %s',
    async (indexed) => {
      const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
        kind: 'acquired',
        document: stylesheet,
      }))

      const { analyzer, framework, styling, resolveSpecifier } = createFixture(
        indexed ? [component, stylesheet] : [component],
        true,
        undefined,
        undefined,
        undefined,
        acquireResource,
      )

      const locate = createSourceLocationResolver(component)
      const location = locate(0, component.content.length)
      const resolutionLimitation = {
        reason: 'Authored resource resolution is unsupported.',
        location: locate(0, 1),
      }

      framework.analyze.mockImplementationOnce((document) => ({
        ...createFrameworkResult(document),
        styleBlocks: [
          {
            languageId: 'css',
            location,
            scopes: [{ kind: 'component', owner: location }],
            resolutionLimitation,
          },
        ],
      }))

      const result = await analyze(analyzer)

      expect(result.status).toBe('partial')
      expect(acquireResource).not.toHaveBeenCalled()
      expect(resolveSpecifier).not.toHaveBeenCalled()

      expect(result.sourceDocuments).toEqual(indexed ? [component, stylesheet] : [component])
      expect(result.embeddedStyles).toHaveLength(1)
      expect(result.embeddedStyles[0]?.block.resolutionLimitation).toEqual(resolutionLimitation)
      expect(result.embeddedStyles[0]?.result.status).toBe('complete')
      expect(result.embeddedStyles[0]?.result.rules).toHaveLength(1)
      expect(result.externalStyles).toEqual([])
      expect(result.importedStyles).toEqual([])

      expect(result.resourceRelationships).toMatchObject([
        {
          importerUri: component.uri,
          resource: {
            kind: 'stylesheet-import',
            reference: {
              specifier: './shared.css',
              location,
              specifierLocation: location,
            },
            resolutionLimitation,
          },
          target: { kind: 'unsupported' },
        },
      ])

      expect(result.diagnostics).toEqual([
        {
          code: 'core-resource-unsupported',
          severity: 'warning',
          source: 'core',
          message:
            'Resource unsupported: ./shared.css (Authored resource resolution is unsupported.)',
          location: resolutionLimitation.location,
        },
      ])

      const expectedUris = indexed ? [component.uri, stylesheet.uri] : [component.uri]

      expect(result.findings.styleRules.map(({ location }) => location.uri).sort()).toEqual(
        [...expectedUris].sort(),
      )

      expect(
        result.contextualFindings.styleRules.map(({ location }) => location.uri).sort(),
      ).toEqual([...expectedUris].sort())

      expect(styling.analyze).toHaveBeenCalledTimes(indexed ? 2 : 1)
    },
  )

  it('expands embedded imports and preserves original component locations', async () => {
    const { analyzer, framework, styling } = createFixture([
      component,
      { ...stylesheet, content: './tokens.css' },
      tokens,
    ])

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
    expect(result.diagnostics).toEqual([])
    expect(result.embeddedStyles).toHaveLength(1)
    expect(result.externalStyles).toEqual([])
    expect(result.importedStyles).toHaveLength(2)
    expect(result.importedStyles.map(({ targetUri }) => targetUri)).toEqual([
      stylesheet.uri,
      tokens.uri,
    ])
    expect(result.importedStyles[1]?.origin).toMatchObject({
      kind: 'embedded',
      importerUri: component.uri,
      block: {
        location: { uri: component.uri },
      },
    })
    expect(result.importedStyles[1]?.importChain).toMatchObject([
      {
        importerUri: component.uri,
        reference: {
          specifier: './shared.css',
          location: { uri: component.uri },
          specifierLocation: { uri: component.uri },
        },
        targetUri: stylesheet.uri,
      },
      {
        importerUri: stylesheet.uri,
        reference: {
          specifier: './tokens.css',
          location: { uri: stylesheet.uri },
        },
        targetUri: tokens.uri,
      },
    ])
    expect(result.importedStyles[1]?.result.rules[0]).toMatchObject({
      location: { uri: tokens.uri },
      scopes: [{ kind: 'component', owner: { uri: component.uri } }],
    })
    expect(result.resourceRelationships).toHaveLength(2)
    expect(result.findings.styleRules).toHaveLength(3)
    expect(styling.analyze).toHaveBeenCalledTimes(3)
  })

  it('returns immutable contextual import snapshots', async () => {
    const { analyzer } = createFixture([
      component,
      { ...stylesheet, content: './tokens.css' },
      tokens,
    ])

    const result = await analyze(analyzer)
    const imported = result.importedStyles[0]

    expect(imported).toBeDefined()
    expect(Object.isFrozen(result.importedStyles)).toBe(true)
    expect(Object.isFrozen(imported)).toBe(true)
    expect(Object.isFrozen(imported?.origin)).toBe(true)
    expect(Object.isFrozen(imported?.importChain)).toBe(true)
    expect(Object.isFrozen(imported?.importChain[0])).toBe(true)
    expect(Object.isFrozen(imported?.importChain[0]?.reference)).toBe(true)
    expect(Object.isFrozen(imported?.result)).toBe(true)
    expect(Object.isFrozen(imported?.result.rules)).toBe(true)
  })
})

describe('Project external template analysis', () => {
  const owner: SourceDocument = {
    ...component,
    content: './card.html',
  }

  const template: SourceDocument = {
    uri: `${root}card.html`,
    languageId: 'html',
    content: 'card',
  }

  it('exposes contextual template findings with original source locations', async () => {
    const { analyzer, framework } = createFixture([owner, template])

    const result = await analyze(analyzer)

    expect(result.externalTemplates).toHaveLength(1)
    expect(result.externalTemplates[0]).toMatchObject({
      importerUri: owner.uri,
      targetUri: template.uri,
      adapterId: framework.id,
      result: {
        documentUri: template.uri,
        status: 'complete',
        classReferences: [
          {
            kind: 'static',
            name: 'card',
            location: createSourceLocationResolver(template)(0, 4),
            component: createSourceLocationResolver(owner)(0, owner.content.length),
          },
        ],
      },
    })
    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: owner.uri,
        resource: {
          kind: 'external-template',
          reference: { specifier: './card.html' },
        },
        target: {
          kind: 'resolved',
          uri: template.uri,
        },
      },
    ])
    expect(framework.externalTemplates.analyze).toHaveBeenCalledTimes(1)
  })

  it('interprets templates without a standalone adapter', async () => {
    const { analyzer } = createFixture([owner, template])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents).toHaveLength(1)
    expect(result.documents[0]?.document.uri).toBe(owner.uri)
    expect(result.externalTemplates[0]?.result.status).toBe('complete')
    expect(result.resourceRelationships[0]?.target.kind).toBe('resolved')
  })

  it('preserves independent ownership for shared templates', async () => {
    const badge = {
      ...owner,
      uri: `${root}Badge.vue`,
    }

    const { analyzer, framework } = createFixture([owner, badge, template])

    const result = await analyze(analyzer)

    expect(result.externalTemplates).toHaveLength(2)
    expect(
      result.externalTemplates.map(({ result }) => result.classReferences[0]?.component),
    ).toMatchObject([{ uri: owner.uri }, { uri: badge.uri }])
    expect(
      result.externalTemplates.map(({ result }) => result.classReferences[0]?.location),
    ).toMatchObject([{ uri: template.uri }, { uri: template.uri }])
    expect(framework.externalTemplates.analyze).toHaveBeenCalledTimes(2)
  })

  it('updates contextual findings when template content changes', async () => {
    const { analyzer, provider, framework } = createFixture([owner, template])

    const first = await analyze(analyzer)

    provider.register({
      ...template,
      content: 'badge',
    })

    const second = await analyze(analyzer)

    expect(first.externalTemplates[0]?.result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
    ])
    expect(second.externalTemplates[0]?.result.classReferences).toMatchObject([
      { kind: 'static', name: 'badge' },
    ])
    expect(second.documents[0]).toBe(first.documents[0])
    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(framework.externalTemplates.analyze).toHaveBeenCalledTimes(2)
  })

  it('removes and restores contextual findings when resources change', async () => {
    const { analyzer, provider, framework } = createFixture([owner, template])

    const first = await analyze(analyzer)

    provider.remove(template.uri)

    const missing = await analyze(analyzer)

    expect(missing.status).toBe('partial')
    expect(missing.externalTemplates).toEqual([])
    expect(missing.resourceRelationships[0]?.target.kind).toBe('missing')
    expect(missing.diagnostics).toMatchObject([{ code: 'core-resource-missing' }])

    provider.register(template)

    const recovered = await analyze(analyzer)

    expect(recovered.externalTemplates).toEqual(first.externalTemplates)
    expect(recovered.resourceRelationships[0]?.target.kind).toBe('resolved')
    expect(framework.analyze).toHaveBeenCalledTimes(1)
  })

  it('includes contextual failures in project status and diagnostics', async () => {
    const { analyzer, framework } = createFixture([owner, template])

    framework.externalTemplates.analyze.mockRejectedValueOnce(
      new Error('External template analysis failed'),
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.resourceRelationships[0]?.target.kind).toBe('resolved')
    expect(result.externalTemplates[0]?.result.status).toBe('failed')
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'core-external-template-analysis-failed',
        severity: 'error',
        message: 'External template analysis failed',
        location: createSourceLocationResolver(owner)(0, owner.content.length),
      }),
    )
  })

  it('returns immutable contextual template snapshots', async () => {
    const { analyzer } = createFixture([owner, template])

    const result = await analyze(analyzer)
    const external = result.externalTemplates[0]
    const reference = external?.result.classReferences[0]

    expect(external).toBeDefined()
    expect(Object.isFrozen(result.externalTemplates)).toBe(true)
    expect(Object.isFrozen(external)).toBe(true)
    expect(Object.isFrozen(external?.reference)).toBe(true)
    expect(Object.isFrozen(external?.reference.component)).toBe(true)
    expect(Object.isFrozen(external?.result)).toBe(true)
    expect(Object.isFrozen(external?.result.classReferences)).toBe(true)
    expect(Object.isFrozen(reference)).toBe(true)
    expect(Object.isFrozen(reference?.component)).toBe(true)
    expect(Object.isFrozen(reference?.location)).toBe(true)
  })

  it('supersedes pending template analysis when a resource disappears', async () => {
    const { analyzer, provider, framework } = createFixture([owner, template])
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    const originalAnalyze = framework.externalTemplates.analyze.getMockImplementation()

    if (!originalAnalyze) {
      throw new Error('Expected external template analyzer implementation')
    }

    framework.externalTemplates.analyze.mockImplementationOnce(async (document, reference) => {
      started.resolve(undefined)

      await deferred.promise

      return originalAnalyze(document, reference)
    })

    const pending = analyzer.analyze()

    await started.promise

    provider.remove(template.uri)

    const current = await analyze(analyzer)

    deferred.resolve(undefined)

    expect(await pending).toEqual({ kind: 'superseded' })
    expect(current.status).toBe('partial')
    expect(current.externalTemplates).toEqual([])
    expect(current.resourceRelationships[0]?.target.kind).toBe('missing')
  })
})

describe('Project contextual document support', () => {
  const owner: SourceDocument = {
    ...component,
    content: './card.html',
  }

  const template: SourceDocument = {
    uri: `${root}card.html`,
    languageId: 'html',
    content: 'card',
  }

  it('retains unsupported classification for unreferenced documents', async () => {
    const unrelated = {
      ...template,
      uri: `${root}unrelated.html`,
    }

    const { analyzer } = createFixture([owner, template, unrelated])

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([unrelated])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-unsupported-project-language',
        location: { uri: unrelated.uri },
      },
    ])
  })

  it('recognizes partially interpreted templates as supported documents', async () => {
    const { analyzer, framework } = createFixture([owner, template])

    framework.externalTemplates.analyze.mockResolvedValueOnce({
      documentUri: template.uri,
      status: 'partial',
      classReferences: [],
      diagnostics: [
        {
          code: 'test-template-warning',
          severity: 'warning',
          message: 'Incomplete template findings',
          source: 'test',
        },
      ],
    })

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.diagnostics).toMatchObject([{ code: 'test-template-warning' }])
  })

  it('retains unsupported classification when interpretation fails', async () => {
    const { analyzer, framework } = createFixture([owner, template])

    framework.externalTemplates.analyze.mockRejectedValueOnce(
      new Error('Template interpretation failed'),
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([template])
    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'core-unsupported-project-language',
      'core-external-template-analysis-failed',
    ])
  })

  it('updates classification when the owning component is removed', async () => {
    const { analyzer, provider } = createFixture([owner, template])

    const first = await analyze(analyzer)

    provider.remove(owner.uri)

    const second = await analyze(analyzer)

    expect(first.status).toBe('complete')
    expect(first.unsupportedDocuments).toEqual([])
    expect(second.status).toBe('failed')
    expect(second.externalTemplates).toEqual([])
    expect(second.unsupportedDocuments).toEqual([template])
  })
})

describe('Project effective template interpretation', () => {
  const owner: SourceDocument = {
    ...component,
    content: './card.html',
  }

  const template: SourceDocument = {
    uri: `${root}card.html`,
    languageId: 'html',
    content: 'card',
  }

  function createStandaloneAdapter() {
    return {
      id: 'test-html',
      kind: 'framework',
      supportedLanguageIds: ['html'],
      analyze: vi.fn<FrameworkAdapter['analyze']>((document) => ({
        ...createFrameworkResult(document, 'partial'),
        diagnostics: [
          {
            code: 'test-standalone-warning',
            severity: 'warning',
            message: 'Incomplete standalone interpretation',
            source: 'test-html',
            location: createSourceLocationResolver(document)(0, document.content.length),
          },
        ],
      })),
    } satisfies FrameworkAdapter
  }

  function createInterpretationFixture(documents: readonly SourceDocument[] = [owner, template]) {
    const standalone = createStandaloneAdapter()

    return {
      ...createFixture(documents, true, undefined, undefined, standalone),
      standalone,
    }
  }

  it('uses contextual findings instead of competing standalone findings', async () => {
    const { analyzer, standalone } = createInterpretationFixture([owner, template, stylesheet])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents.find(({ document }) => document.uri === template.uri)).toMatchObject({
      adapterId: standalone.id,
      result: {
        status: 'partial',
        diagnostics: [{ code: 'test-standalone-warning' }],
      },
    })
    expect(result.findings.classes.references).toEqual(
      result.externalTemplates[0]?.result.classReferences,
    )
    expect(result.findings.classes.relationships).toHaveLength(1)
    expect(standalone.analyze).toHaveBeenCalledTimes(1)
  })

  it('excludes failed standalone interpretations after contextual success', async () => {
    const { analyzer, standalone } = createInterpretationFixture()

    standalone.analyze.mockImplementationOnce((document) => ({
      ...createFrameworkResult(document, 'failed'),
      diagnostics: [
        {
          code: 'test-standalone-failure',
          severity: 'error',
          message: 'Standalone interpretation failed',
          source: 'test-html',
        },
      ],
    }))

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.findings.classes.references).toEqual(
      result.externalTemplates[0]?.result.classReferences,
    )
    expect(result.documents.find(({ document }) => document.uri === template.uri)).toMatchObject({
      result: { status: 'failed' },
    })
  })

  it('retains diagnostics from partial contextual interpretations', async () => {
    const { analyzer, framework } = createInterpretationFixture()

    framework.externalTemplates.analyze.mockImplementationOnce((document, reference) => ({
      ...createFrameworkResult(document, 'partial'),
      classReferences: createFrameworkResult(document).classReferences.map((classReference) => ({
        ...classReference,
        component: reference.component,
      })),
      diagnostics: [
        {
          code: 'test-contextual-warning',
          severity: 'warning',
          message: 'Incomplete contextual interpretation',
          source: 'test-vue',
        },
      ],
    }))

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.diagnostics.map(({ code }) => code)).toEqual(['test-contextual-warning'])
    expect(result.findings.classes.references).toEqual(
      result.externalTemplates[0]?.result.classReferences,
    )
  })

  it('retains standalone findings when contextual interpretation fails', async () => {
    const { analyzer, framework } = createInterpretationFixture()

    framework.externalTemplates.analyze.mockRejectedValueOnce(
      new Error('Contextual interpretation failed'),
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'test-standalone-warning',
      'core-external-template-analysis-failed',
    ])
    expect(result.findings.classes.references).toEqual(
      createFrameworkResult(template).classReferences,
    )
  })

  it('aggregates shared contextual templates without standalone duplicates', async () => {
    const badge = {
      ...owner,
      uri: `${root}Badge.vue`,
    }

    const { analyzer } = createInterpretationFixture([owner, badge, template, stylesheet])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.findings.classes.references).toHaveLength(2)
    expect(result.findings.classes.references).toEqual(
      result.externalTemplates.flatMap(({ result }) => result.classReferences),
    )
    expect(result.findings.classes.references.map(({ component }) => component?.uri)).toEqual([
      owner.uri,
      badge.uri,
    ])
    expect(result.findings.classes.relationships).toHaveLength(2)
  })

  it('restores cached standalone findings when the owning component is removed', async () => {
    const { analyzer, provider, standalone } = createInterpretationFixture()

    const first = await analyze(analyzer)

    provider.remove(owner.uri)

    const second = await analyze(analyzer)

    expect(second.status).toBe('partial')
    expect(second.externalTemplates).toEqual([])
    expect(second.diagnostics.map(({ code }) => code)).toEqual(['test-standalone-warning'])
    expect(second.findings.classes.references).toEqual(
      createFrameworkResult(template).classReferences,
    )
    expect(second.documents[0]).toBe(
      first.documents.find(({ document }) => document.uri === template.uri),
    )
    expect(standalone.analyze).toHaveBeenCalledTimes(1)

    expect(first.status).toBe('complete')
    expect(first.diagnostics).toEqual([])
    expect(first.findings.classes.references[0]?.component?.uri).toBe(owner.uri)
  })

  it('retains unrelated standalone diagnostics and findings', async () => {
    const unrelated = {
      ...template,
      uri: `${root}unrelated.html`,
      content: 'unrelated',
    }

    const { analyzer } = createInterpretationFixture([owner, template, unrelated])

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'test-standalone-warning',
        location: { uri: unrelated.uri },
      },
    ])
    expect(result.findings.classes.references).toHaveLength(2)
    expect(result.findings.classes.references).toEqual(
      expect.arrayContaining([
        ...createFrameworkResult(unrelated).classReferences,
        ...(result.externalTemplates[0]?.result.classReferences ?? []),
      ]),
    )
  })
})

describe('Project contextual findings', () => {
  const badge: SourceDocument = {
    ...component,
    uri: `${root}Badge.vue`,
  }

  const importingStylesheet: SourceDocument = {
    ...stylesheet,
    content: './tokens.css',
  }

  it('preserves authored findings alongside contextual interpretations', async () => {
    const { analyzer, styling } = createFixture([component, stylesheet])

    const result = await analyze(analyzer)

    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.contextualFindings.styleRules).toHaveLength(2)
    expect(result.contextualFindings.styleRules).toEqual([
      ...result.findings.styleRules,
      ...result.externalStyles.flatMap(({ result }) => result.rules),
    ])
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.contextualFindings.classes.definitions).toHaveLength(2)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('preserves independent external and imported styling contexts', async () => {
    const { analyzer, styling } = createFixture([component, badge, importingStylesheet, tokens])

    const result = await analyze(analyzer)

    expect(result.findings.styleRules).toHaveLength(2)
    expect(result.contextualFindings.styleRules).toHaveLength(6)
    expect(result.contextualFindings.classes.definitions).toHaveLength(6)

    expect(
      result.contextualFindings.styleRules
        .filter(({ location }) => location.uri === tokens.uri)
        .map(({ scopes }) => scopes),
    ).toMatchObject([
      [{ kind: 'global' }],
      [{ kind: 'component', owner: { uri: component.uri } }],
      [{ kind: 'component', owner: { uri: badge.uri } }],
    ])

    expect(result.externalStyles).toHaveLength(2)
    expect(result.importedStyles).toHaveLength(2)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('removes only the contextual findings of a removed owner', async () => {
    const { analyzer, provider, framework, styling } = createFixture([
      component,
      badge,
      importingStylesheet,
      tokens,
    ])

    const first = await analyze(analyzer)

    provider.remove(component.uri)

    const second = await analyze(analyzer)

    expect(second.findings.styleRules).toEqual(first.findings.styleRules)
    expect(second.contextualFindings.styleRules).toHaveLength(4)

    const owners = second.contextualFindings.styleRules.flatMap(({ scopes }) =>
      scopes.flatMap((scope) => (scope.kind === 'component' ? [scope.owner.uri] : [])),
    )

    expect(owners).toEqual([badge.uri, badge.uri])
    expect(second.externalStyles).toHaveLength(1)
    expect(second.importedStyles).toHaveLength(1)

    expect(first.contextualFindings.styleRules).toHaveLength(6)
    expect(first.externalStyles).toHaveLength(2)
    expect(first.importedStyles).toHaveLength(2)

    expect(framework.analyze).toHaveBeenCalledTimes(2)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('produces equivalent contextual findings across unchanged runs', async () => {
    const { analyzer, framework, styling } = createFixture([component, importingStylesheet, tokens])

    const first = await analyze(analyzer)
    const second = await analyze(analyzer)

    expect(second.findings).toEqual(first.findings)
    expect(second.contextualFindings).toEqual(first.contextualFindings)
    expect(second.externalStyles).toEqual(first.externalStyles)
    expect(second.importedStyles).toEqual(first.importedStyles)

    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('retains authored findings when contextual analysis fails', async () => {
    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn(() => {
        throw new Error('Contextual analysis failed')
      }),
    } satisfies StylingAdapter

    const { analyzer } = createFixture([component, stylesheet], true, () => contextual)

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.externalStyles[0]?.result.status).toBe('failed')
    expect(result.contextualFindings).toEqual(result.findings)
  })

  it('retains authored findings when no contextual resources exist', async () => {
    const { analyzer, styling } = createFixture([stylesheet, tokens])

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.contextualFindings).toEqual(result.findings)
    expect(result.externalStyles).toEqual([])
    expect(result.importedStyles).toEqual([])
    expect(styling.analyze).toHaveBeenCalledTimes(2)
  })
})

describe('Project effective resource interpretation', () => {
  const owner: SourceDocument = {
    ...component,
    content: './card.html',
  }

  const template: SourceDocument = {
    uri: `${root}card.html`,
    languageId: 'html',
    content: './shared.css',
  }

  const importingStylesheet: SourceDocument = {
    ...stylesheet,
    content: './tokens.css',
  }

  function createResourceInterpretationFixture(
    documents: readonly SourceDocument[] = [owner, template, importingStylesheet, tokens],
    externalSpecifier = './shared.css',
  ) {
    const standalone = {
      id: 'test-html',
      kind: 'framework',
      supportedLanguageIds: ['html'],
      analyze: vi.fn<FrameworkAdapter['analyze']>((document) => {
        const location = createSourceLocationResolver(document)(0, document.content.length)

        return {
          ...createFrameworkResult(document),
          externalStyleReferences: [
            {
              specifier: externalSpecifier,
              location,
              specifierLocation: location,
              scopes: [{ kind: 'component', owner: location }],
            },
          ],
          styleBlocks: [
            {
              languageId: 'css',
              location,
              scopes: [{ kind: 'component', owner: location }],
            },
          ],
        }
      }),
    } satisfies FrameworkAdapter

    const selectExternal = vi.fn(() => undefined)
    const selectImported = vi.fn(() => undefined)

    return {
      ...createFixture(documents, true, selectExternal, selectImported, standalone),
      standalone,
      selectExternal,
      selectImported,
    }
  }

  it('excludes superseded external stylesheet relationships and execution', async () => {
    const { analyzer, selectExternal } = createResourceInterpretationFixture()

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.externalStyles).toEqual([])
    expect(selectExternal).not.toHaveBeenCalled()

    expect(
      result.resourceRelationships.some(({ resource }) => resource.kind === 'external-style'),
    ).toBe(false)
  })

  it('excludes superseded embedded stylesheet import expansion', async () => {
    const { analyzer, selectImported } = createResourceInterpretationFixture()

    const result = await analyze(analyzer)

    expect(result.embeddedStyles).toHaveLength(1)
    expect(result.embeddedStyles[0]?.result.imports).toMatchObject([{ specifier: './shared.css' }])

    expect(result.importedStyles).toEqual([])
    expect(selectImported).not.toHaveBeenCalled()

    expect(
      result.resourceRelationships.some(
        ({ importerUri, resource }) =>
          importerUri === template.uri && resource.kind === 'stylesheet-import',
      ),
    ).toBe(false)
  })

  it('excludes missing resource diagnostics from superseded interpretations', async () => {
    const { analyzer } = createResourceInterpretationFixture([owner, template], './missing.css')

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.resourceRelationships).toHaveLength(1)
    expect(result.resourceRelationships[0]?.resource.kind).toBe('external-template')
    expect(result.externalStyles).toEqual([])
    expect(result.importedStyles).toEqual([])
  })

  it('restores standalone stylesheet resources when contextual analysis fails', async () => {
    const { analyzer, framework, selectExternal, selectImported } =
      createResourceInterpretationFixture()

    framework.externalTemplates.analyze.mockRejectedValueOnce(
      new Error('Contextual interpretation failed'),
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(result.externalTemplates[0]?.result.status).toBe('failed')
    expect(result.externalStyles).toHaveLength(1)
    expect(result.importedStyles).toHaveLength(3)

    expect(selectExternal).toHaveBeenCalledTimes(1)
    expect(selectImported).toHaveBeenCalledTimes(3)

    expect(
      result.resourceRelationships.filter(({ importerUri }) => importerUri === template.uri),
    ).toHaveLength(2)

    expect(result.findings.styleRules).toHaveLength(3)
    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'core-external-template-analysis-failed',
    ])
  })

  it('restores missing resource diagnostics after owner removal', async () => {
    const { analyzer, provider, standalone } = createResourceInterpretationFixture(
      [owner, template],
      './missing.css',
    )

    const previous = await analyze(analyzer)

    provider.remove(owner.uri)

    const current = await analyze(analyzer)

    expect(current.status).toBe('partial')
    expect(current.externalTemplates).toEqual([])
    expect(current.resourceRelationships).toHaveLength(2)

    expect(current.diagnostics.map(({ code }) => code)).toEqual([
      'core-resource-missing',
      'core-resource-missing',
      'core-contextual-import-missing',
    ])

    expect(standalone.analyze).toHaveBeenCalledTimes(1)

    expect(previous.status).toBe('complete')
    expect(previous.diagnostics).toEqual([])
    expect(previous.resourceRelationships).toHaveLength(1)
  })

  it('restores cached standalone resources without modifying previous snapshots', async () => {
    const { analyzer, provider, standalone, styling } = createResourceInterpretationFixture()

    const previous = await analyze(analyzer)

    provider.remove(owner.uri)

    const current = await analyze(analyzer)

    expect(current.status).toBe('complete')
    expect(current.diagnostics).toEqual([])
    expect(current.externalTemplates).toEqual([])
    expect(current.externalStyles).toHaveLength(1)
    expect(current.importedStyles).toHaveLength(3)
    expect(current.findings.styleRules).toHaveLength(3)

    expect(current.documents[0]).toBe(
      previous.documents.find(({ document }) => document.uri === template.uri),
    )
    expect(current.embeddedStyles[0]).toBe(previous.embeddedStyles[0])

    expect(standalone.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(3)

    expect(previous.externalStyles).toEqual([])
    expect(previous.importedStyles).toEqual([])
    expect(previous.findings.styleRules).toHaveLength(2)
    expect(previous.contextualFindings.styleRules).toHaveLength(2)
  })

  it('preserves unrelated standalone stylesheet findings and relationships', async () => {
    const { analyzer } = createResourceInterpretationFixture()

    const result = await analyze(analyzer)

    expect(result.findings.styleRules).toHaveLength(2)
    expect(result.contextualFindings).toEqual(result.findings)

    expect(result.findings.styleRules.map(({ location }) => location.uri)).toEqual([
      stylesheet.uri,
      tokens.uri,
    ])

    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: owner.uri,
        resource: { kind: 'external-template' },
        target: { kind: 'resolved', uri: template.uri },
      },
      {
        importerUri: stylesheet.uri,
        resource: { kind: 'stylesheet-import' },
        target: { kind: 'resolved', uri: tokens.uri },
      },
    ])
  })
})

describe('Project resource acquisition', () => {
  it.each(['relative-url', 'module'] as const)(
    'propagates %s without an acquisition service',
    async (mode) => {
      const { analyzer, framework, resolveSpecifier } = createFixture([component, stylesheet])

      framework.analyze.mockImplementation((document) => {
        const location = createSourceLocationResolver(document)(0, document.content.length)

        return {
          ...createFrameworkResult(document),
          externalStyleReferences: [
            {
              specifier: document.content,
              location,
              specifierLocation: location,
              scopes: [],
              resolutionMode: mode,
            },
          ],
        }
      })

      const result = await analyze(analyzer)

      expect(resolveSpecifier).toHaveBeenCalledWith(component.content, component.uri, mode)
      expect(result.resourceRelationships[0]?.target).toEqual({
        kind: 'resolved',
        uri: stylesheet.uri,
      })
    },
  )

  it('isolates acquisition outcomes by authored resolution mode', async () => {
    const acquireResource = vi.fn<ResourceAcquirer>(async (_, __, mode) => {
      if (mode === 'module') {
        return { kind: 'acquired', document: stylesheet }
      }

      return mode === 'relative-url' ? { kind: 'missing' } : { kind: 'unsupported' }
    })

    const { analyzer, framework } = createFixture(
      [component],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    framework.analyze.mockImplementation((document) => {
      const location = createSourceLocationResolver(document)(0, document.content.length)

      return {
        ...createFrameworkResult(document),
        externalStyleReferences: (
          ['relative-url', 'module', undefined, 'relative-url', 'module', undefined] as const
        ).map((mode) => ({
          specifier: document.content,
          location,
          specifierLocation: location,
          scopes: [],
          ...(mode === undefined ? {} : { resolutionMode: mode }),
        })),
      }
    })

    const result = await analyze(analyzer)

    expect(acquireResource.mock.calls).toEqual([
      [component, component.content, 'relative-url'],
      [component, component.content, 'module'],
      [component, component.content],
    ])

    expect(result.resourceRelationships.map(({ target }) => target.kind)).toEqual([
      'missing',
      'resolved',
      'unsupported',
      'missing',
      'resolved',
      'unsupported',
    ])
  })

  it.each(['scss', 'sass', 'less'])(
    'preserves acquired stylesheets with unsupported languages: %s',
    async (languageId) => {
      const unsupported: SourceDocument = {
        uri: root + 'shared.' + languageId,
        languageId,
        content: '.card { color: red; }',
      }

      const owner: SourceDocument = {
        ...component,
        content: './shared.' + languageId,
      }

      const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
        kind: 'acquired',
        document: unsupported,
      }))

      const { analyzer, provider, styling, resolveSpecifier } = createFixture(
        [owner],
        true,
        undefined,
        undefined,
        undefined,
        acquireResource,
      )

      const result = await analyze(analyzer)

      expect(result.status).toBe('partial')
      expect(result.sourceDocuments).toEqual([owner, unsupported])
      expect(result.unsupportedDocuments).toEqual([unsupported])
      expect(result.documents.map(({ document }) => document)).toEqual([owner])

      expect(result.resourceRelationships).toMatchObject([
        {
          importerUri: owner.uri,
          resource: {
            kind: 'external-style',
            reference: { specifier: owner.content },
          },
          target: {
            kind: 'unsupported-language',
            uri: unsupported.uri,
            languageId,
          },
        },
      ])

      expect(result.diagnostics.map(({ code }) => code).sort()).toEqual([
        'core-resource-unsupported-language',
        'core-unsupported-project-language',
      ])

      expect(result.externalStyles).toEqual([])
      expect(result.importedStyles).toEqual([])
      expect(result.findings.styleRules).toEqual([])
      expect(result.contextualFindings.styleRules).toEqual([])

      expect(styling.analyze).not.toHaveBeenCalled()
      expect(resolveSpecifier).not.toHaveBeenCalled()
      expect(acquireResource).toHaveBeenCalledExactlyOnceWith(owner, owner.content)

      expect(provider.list()).toEqual([owner])
    },
  )

  it.each([
    { placement: 'late' as const },
    { placement: 'leading' as const, modifiers: 'print' },
    { placement: 'leading' as const, modifiers: 'layer(theme)' },
    { placement: 'leading' as const, modifiers: 'supports(display: grid)' },
  ])('does not acquire or expand ineligible stylesheet imports: %j', async (eligibility) => {
    const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
      kind: 'acquired',
      document: stylesheet,
    }))

    const { analyzer, styling, resolveSpecifier } = createFixture(
      [component, stylesheet, tokens],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    styling.analyze.mockImplementation((document) => {
      const location = createSourceLocationResolver(document)(0, document.content.length)

      return {
        ...createStylingResult(document),
        imports:
          document.uri === stylesheet.uri
            ? [
                {
                  specifier: './tokens.css',
                  location,
                  specifierLocation: location,
                  ...eligibility,
                },
              ]
            : [],
      }
    })

    const result = await analyze(analyzer)

    expect(result.status).toBe('partial')
    expect(acquireResource).toHaveBeenCalledTimes(1)
    expect(acquireResource).toHaveBeenCalledWith(component, './shared.css')

    expect(resolveSpecifier).toHaveBeenCalledWith('./tokens.css', stylesheet.uri)

    expect(result.externalStyles).toHaveLength(1)
    expect(result.importedStyles).toEqual([])
    expect(result.sourceDocuments).toEqual([component, stylesheet, tokens])

    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: component.uri,
        target: { kind: 'resolved', uri: stylesheet.uri },
      },
      {
        importerUri: stylesheet.uri,
        resource: {
          kind: 'stylesheet-import',
          reference: {
            specifier: './tokens.css',
            ...eligibility,
          },
        },
        target: { kind: 'resolved', uri: tokens.uri },
      },
    ])

    expect(result.diagnostics).toMatchObject([
      {
        code:
          eligibility.placement === 'late'
            ? 'stylesheet-import-late'
            : 'stylesheet-import-modifiers-unsupported',
      },
    ])
  })

  it('recursively acquires referenced documents and preserves provenance', async () => {
    const acquiredStylesheet: SourceDocument = {
      ...stylesheet,
      content: './tokens.css',
      provenance: {
        origin: 'workspace',
        packageName: 'shared',
        packageRootUri: root,
      },
    }

    const acquireResource = vi.fn<ResourceAcquirer>(async (_importer, specifier) => {
      if (specifier === './shared.css') {
        return { kind: 'acquired', document: acquiredStylesheet }
      }

      if (specifier === './tokens.css') {
        return { kind: 'acquired', document: tokens }
      }

      return { kind: 'missing' }
    })

    const { analyzer, provider, styling } = createFixture(
      [component],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.sourceDocuments).toEqual([component, acquiredStylesheet, tokens])
    expect(result.documents.map(({ document }) => document)).toEqual(result.sourceDocuments)
    expect(result.resourceRelationships).toHaveLength(2)
    expect(result.importedStyles).toHaveLength(1)
    expect(result.findings.styleRules).toHaveLength(2)
    expect(provider.list()).toEqual([component])
    expect(acquireResource).toHaveBeenCalledTimes(2)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
    expect(Object.isFrozen(result.sourceDocuments[1]?.provenance)).toBe(true)
  })

  it('deduplicates acquired documents referenced by multiple consumers', async () => {
    const badge = { ...component, uri: root + 'Badge.vue' }

    const acquireResource = vi.fn<ResourceAcquirer>(async () => ({
      kind: 'acquired',
      document: stylesheet,
    }))

    const { analyzer, styling } = createFixture(
      [component, badge],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.sourceDocuments).toEqual([component, badge, stylesheet])
    expect(result.documents).toHaveLength(3)
    expect(result.resourceRelationships).toHaveLength(2)
    expect(result.externalStyles).toHaveLength(2)
    expect(result.findings.styleRules).toHaveLength(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(acquireResource).toHaveBeenCalledTimes(2)
  })

  it('reconciles resources discovered only by contextual styling adapters', async () => {
    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn<StylingAdapter['analyze']>((document) => {
        const location = createSourceLocationResolver(document)(0, document.content.length)

        return {
          ...createStylingResult(document),
          imports: [
            {
              specifier: './tokens.css',
              location,
              specifierLocation: location,
              placement: 'leading',
            },
          ],
        }
      }),
    } satisfies StylingAdapter

    const acquiredTokens = { ...tokens, content: './theme.css' }
    const theme = { ...tokens, uri: root + 'theme.css', content: 'theme' }

    const acquireResource = vi.fn<ResourceAcquirer>(async (_importer, specifier) => {
      if (specifier === './shared.css') {
        return { kind: 'acquired', document: stylesheet }
      }

      if (specifier === './tokens.css') {
        return { kind: 'acquired', document: acquiredTokens }
      }

      if (specifier === './theme.css') {
        return { kind: 'acquired', document: theme }
      }

      return { kind: 'missing' }
    })

    const { analyzer } = createFixture(
      [component],
      true,
      () => contextual,
      undefined,
      undefined,
      acquireResource,
    )

    const result = await analyze(analyzer)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.sourceDocuments).toEqual([component, stylesheet, acquiredTokens, theme])
    expect(result.documents).toHaveLength(4)
    expect(result.effectiveDocuments).toHaveLength(4)
    expect(result.findings.styleRules).toHaveLength(3)
    expect(result.importedStyles.map(({ targetUri }) => targetUri)).toEqual([tokens.uri, theme.uri])
    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: component.uri,
        target: { kind: 'resolved', uri: stylesheet.uri },
      },
      {
        importerUri: tokens.uri,
        target: { kind: 'resolved', uri: theme.uri },
      },
    ])
    expect(acquireResource).toHaveBeenCalledTimes(3)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
  })

  it.each(['missing', 'excluded', 'unsupported'] as const)(
    'preserves explicit %s acquisition outcomes',
    async (kind) => {
      const acquireResource = vi.fn<ResourceAcquirer>(async () => ({ kind }))

      const { analyzer, resolveSpecifier } = createFixture(
        [component],
        true,
        undefined,
        undefined,
        undefined,
        acquireResource,
      )

      const result = await analyze(analyzer)

      expect(result.status).toBe('partial')
      expect(result.sourceDocuments).toEqual([component])
      expect(result.resourceRelationships[0]?.target).toEqual({ kind })
      expect(result.diagnostics).toMatchObject([{ code: 'core-resource-' + kind }])
      expect(resolveSpecifier).not.toHaveBeenCalled()
      expect(acquireResource).toHaveBeenCalledTimes(1)
    },
  )

  it('discards acquisitions from superseded project runs', async () => {
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    const acquireResource = vi.fn<ResourceAcquirer>(async () => {
      started.resolve(undefined)
      await deferred.promise

      return { kind: 'acquired', document: stylesheet }
    })

    const { analyzer, provider, styling } = createFixture(
      [component],
      true,
      undefined,
      undefined,
      undefined,
      acquireResource,
    )

    const pending = analyzer.analyze()
    await started.promise

    provider.remove(component.uri)

    const current = await analyze(analyzer)

    deferred.resolve(undefined)

    expect(await pending).toEqual({ kind: 'superseded' })
    expect(current.sourceDocuments).toEqual([])
    expect(current.documents).toEqual([])
    expect(styling.analyze).not.toHaveBeenCalled()
  })
})
