import type {
  FrameworkAdapter,
  SourceDocument,
  StylesheetImport,
  StylingAdapter,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/adapter-registry.js'
import { analyzeDocument } from '../src/document-analysis.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from '../src/external-style-analysis.js'
import { analyzeImportedStyles } from '../src/imported-style-analysis.js'
import { createSourceDocumentIndex } from '../src/source-document-index.js'
import { createSourceLocationResolver } from '../src/source.js'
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

function createImport(
  document: SourceDocument,
  specifier: string,
  overrides: Partial<StylesheetImport> = {},
): StylesheetImport {
  const location = createSourceLocationResolver(document)(0, document.content.length)

  return {
    specifier,
    location,
    specifierLocation: location,
    placement: 'leading',
    ...overrides,
  }
}

async function createFixture(
  documents: readonly SourceDocument[] = [stylesheet, tokens],
  imports: ReadonlyMap<string, readonly StylesheetImport[]> = new Map(),
) {
  const framework = {
    id: 'test-vue',
    kind: 'framework',
    supportedLanguageIds: ['vue'],
    analyze: createFrameworkResult,
  } satisfies FrameworkAdapter

  const styling = {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: vi.fn((document: SourceDocument) => ({
      ...createStylingResult(document),
      imports: imports.get(document.uri) ?? [],
    })),
  } satisfies StylingAdapter

  const provider = createSourceDocumentIndex()

  provider.register(component)

  for (const document of documents) {
    provider.register(document)
  }

  const registry = createAdapterRegistry([framework, styling])

  const analyses = await Promise.all([
    analyzeDocument(component, framework),
    ...documents
      .filter(({ languageId }) => languageId === 'css')
      .map((document) => analyzeDocument(document, styling)),
  ])

  const location = createSourceLocationResolver(component)(0, component.content.length)

  const scopes = [{ kind: 'component', owner: location }] as const

  function embedded(references: readonly StylesheetImport[]): EmbeddedStyleAnalysis {
    return {
      block: {
        languageId: 'css',
        location,
        scopes,
      },
      adapterId: styling.id,
      result: {
        ...createStylingResult(component),
        imports: references,
      },
    }
  }

  function external(references: readonly StylesheetImport[]): ExternalStyleAnalysis {
    return {
      importerUri: component.uri,
      targetUri: stylesheet.uri,
      reference: {
        specifier: './shared.css',
        location,
        specifierLocation: location,
        scopes,
      },
      adapterId: styling.id,
      result: {
        ...createStylingResult(stylesheet),
        imports: references,
      },
    }
  }

  return {
    analyses,
    styling,
    embedded,
    external,
    scopes,
    options: {
      registry,
      provider,
      resolveSpecifier: (specifier: string) =>
        specifier.startsWith('./')
          ? { kind: 'resolved' as const, uri: `${root}${specifier.slice(2)}` }
          : { kind: 'unsupported' as const },
    },
  }
}

describe('Contextual stylesheet import analysis', () => {
  it.each(['embedded', 'external'] as const)(
    'preserves framework provenance throughout nested imports from %s styles',
    async (kind) => {
      const leaf: SourceDocument = {
        uri: root + 'leaf.css',
        languageId: 'css',
        content: 'leaf',
      }

      const fixture = await createFixture(
        [stylesheet, tokens, leaf],
        new Map([
          [stylesheet.uri, [createImport(stylesheet, './tokens.css')]],
          [tokens.uri, [createImport(tokens, './leaf.css')]],
        ]),
      )

      const composed = fixture.analyses.map((analysis) =>
        analysis.kind === 'framework' ? { ...analysis, adapterId: 'script' } : analysis,
      )

      const embedded = fixture.embedded([createImport(component, './shared.css')])
      const external = fixture.external([createImport(stylesheet, './tokens.css')])

      const selectStylingAdapter = vi.fn(() => undefined)

      const expansion = await analyzeImportedStyles(
        composed,
        kind === 'embedded'
          ? [
              {
                ...embedded,
                block: { ...embedded.block, frameworkId: 'angular' },
              },
            ]
          : [],
        kind === 'external'
          ? [
              {
                ...external,
                reference: { ...external.reference, frameworkId: 'angular' },
              },
            ]
          : [],
        { ...fixture.options, selectStylingAdapter },
      )

      const expectedTargets =
        kind === 'embedded' ? [stylesheet.uri, tokens.uri, leaf.uri] : [tokens.uri, leaf.uri]

      expect(expansion.diagnostics).toEqual([])
      expect(expansion.styles.map(({ targetUri }) => targetUri)).toEqual(expectedTargets)
      expect(selectStylingAdapter).toHaveBeenCalledTimes(expectedTargets.length)

      for (const [index, style] of expansion.styles.entries()) {
        expect(style.importChain).toHaveLength(index + 1)
        expect(selectStylingAdapter).toHaveBeenNthCalledWith(
          index + 1,
          style.origin,
          style.importChain,
          expect.objectContaining({ uri: expectedTargets[index] }),
          'angular',
        )

        const provenance =
          style.origin.kind === 'embedded'
            ? style.origin.block.frameworkId
            : style.origin.reference.frameworkId

        expect(provenance).toBe('angular')
      }

      expect(fixture.styling.analyze).toHaveBeenCalledTimes(3)
    },
  )

  it('expands nested imports from embedded stylesheets', async () => {
    const nested = createImport(stylesheet, './tokens.css')

    const fixture = await createFixture([stylesheet, tokens], new Map([[stylesheet.uri, [nested]]]))

    const reference = createImport(component, './shared.css')
    const embedded = fixture.embedded([reference])

    const expansion = await analyzeImportedStyles(fixture.analyses, [embedded], [], fixture.options)

    expect(expansion.diagnostics).toEqual([])
    expect(expansion.styles.map(({ targetUri }) => targetUri)).toEqual([stylesheet.uri, tokens.uri])
    expect(expansion.styles[1]?.origin).toEqual({
      kind: 'embedded',
      importerUri: component.uri,
      block: embedded.block,
    })
    expect(expansion.styles[1]?.importChain).toEqual([
      {
        importerUri: component.uri,
        reference,
        targetUri: stylesheet.uri,
      },
      {
        importerUri: stylesheet.uri,
        reference: nested,
        targetUri: tokens.uri,
      },
    ])
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('expands imports from external stylesheets', async () => {
    const fixture = await createFixture()
    const reference = createImport(stylesheet, './tokens.css')
    const external = fixture.external([reference])

    const expansion = await analyzeImportedStyles(fixture.analyses, [], [external], fixture.options)

    expect(expansion.diagnostics).toEqual([])
    expect(expansion.styles).toHaveLength(1)
    expect(expansion.styles[0]?.origin).toEqual({
      kind: 'external',
      importerUri: component.uri,
      reference: external.reference,
    })
    expect(expansion.styles[0]?.importChain).toEqual([
      {
        importerUri: stylesheet.uri,
        reference,
        targetUri: tokens.uri,
      },
    ])
  })

  it('projects originating scopes without changing authored locations', async () => {
    const fixture = await createFixture()

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      fixture.options,
    )

    const result = expansion.styles[0]?.result

    expect(result?.documentUri).toBe(stylesheet.uri)
    expect(result?.rules[0]?.location.uri).toBe(stylesheet.uri)
    expect(result?.rules[0]?.scopes).toEqual(fixture.scopes)
    expect(result?.classDefinitions[0]?.scopes).toEqual(fixture.scopes)
    expect(result?.customProperties?.definitions[0]?.context.scopes).toEqual(fixture.scopes)
  })

  it('preserves repeated occurrences without repeating adapter execution', async () => {
    const fixture = await createFixture()
    const reference = createImport(component, './shared.css')

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([reference, reference])],
      [],
      fixture.options,
    )

    expect(expansion.styles).toHaveLength(2)
    expect(expansion.styles[0]).toEqual(expansion.styles[1])
    expect(expansion.styles[0]).not.toBe(expansion.styles[1])
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('reports cycles without expanding active dependencies again', async () => {
    const fixture = await createFixture(
      [stylesheet, tokens],
      new Map([
        [stylesheet.uri, [createImport(stylesheet, './tokens.css')]],
        [tokens.uri, [createImport(tokens, './shared.css')]],
      ]),
    )

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      fixture.options,
    )

    expect(expansion.styles).toHaveLength(2)
    expect(expansion.diagnostics).toMatchObject([
      {
        code: 'core-contextual-import-cycle',
        location: { uri: tokens.uri },
      },
    ])
  })

  it('detects imports returning to the originating external stylesheet', async () => {
    const fixture = await createFixture(
      [stylesheet, tokens],
      new Map([[tokens.uri, [createImport(tokens, './shared.css')]]]),
    )

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [],
      [fixture.external([createImport(stylesheet, './tokens.css')])],
      fixture.options,
    )

    expect(expansion.styles).toHaveLength(1)
    expect(expansion.diagnostics).toMatchObject([{ code: 'core-contextual-import-cycle' }])
  })

  it('reports missing and unsupported resources', async () => {
    const fixture = await createFixture()

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [
        fixture.embedded([
          createImport(component, './missing.css'),
          createImport(component, 'https://example.com/style.css'),
        ]),
      ],
      [],
      fixture.options,
    )

    expect(expansion.styles).toEqual([])
    expect(expansion.diagnostics.map(({ code }) => code)).toEqual([
      'core-contextual-import-missing',
      'core-contextual-import-unsupported',
    ])
  })

  it('does not expand late or modified imports', async () => {
    const fixture = await createFixture()

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [
        fixture.embedded([
          createImport(component, './shared.css', {
            placement: 'late',
          }),
          createImport(component, './tokens.css', {
            modifiers: 'screen',
          }),
        ]),
      ],
      [],
      fixture.options,
    )

    expect(expansion.styles).toEqual([])
    expect(expansion.diagnostics.map(({ code }) => code)).toEqual([
      'stylesheet-import-late',
      'stylesheet-import-modifiers-unsupported',
    ])
  })

  it('shares contextual adapter execution across repeated imports', async () => {
    const fixture = await createFixture()

    const contextual = {
      id: fixture.styling.id,
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn((document: SourceDocument) => createStylingResult(document)),
    } satisfies StylingAdapter

    const selectStylingAdapter = vi.fn(() => contextual)
    const reference = createImport(component, './shared.css')

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([reference, reference])],
      [],
      {
        ...fixture.options,
        selectStylingAdapter,
      },
    )

    expect(expansion.styles).toHaveLength(2)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(selectStylingAdapter).toHaveBeenCalledTimes(2)
    expect(selectStylingAdapter).toHaveBeenCalledWith(
      expansion.styles[0]?.origin,
      expansion.styles[0]?.importChain,
      stylesheet,
      'test-vue',
    )
  })

  it.each([new Error('Contextual selection failed'), 'Contextual selection failed'])(
    'isolates contextual selector failures from sibling imports (%s)',
    async (failure) => {
      const fixture = await createFixture()

      const expansion = await analyzeImportedStyles(
        fixture.analyses,
        [
          fixture.embedded([
            createImport(component, './shared.css'),
            createImport(component, './tokens.css'),
          ]),
        ],
        [],
        {
          ...fixture.options,
          selectStylingAdapter: (_origin, _chain, target) => {
            if (target.uri === stylesheet.uri) {
              throw failure
            }

            return undefined
          },
        },
      )

      expect(expansion.styles).toHaveLength(2)
      expect(expansion.styles[0]?.result.status).toBe('failed')
      expect(expansion.styles[0]?.result.diagnostics).toMatchObject([
        {
          code: 'core-imported-style-analysis-failed',
          message: 'Contextual selection failed',
        },
      ])
      expect(expansion.styles[1]?.result.status).toBe('complete')
    },
  )

  it('limits expansion across originating stylesheets', async () => {
    const fixture = await createFixture()
    const reference = createImport(component, './shared.css')

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [
        fixture.embedded(Array.from({ length: 600 }, () => reference)),
        fixture.embedded(Array.from({ length: 600 }, () => reference)),
        fixture.embedded([reference]),
      ],
      [],
      fixture.options,
    )

    expect(expansion.styles).toHaveLength(1024)
    expect(expansion.diagnostics).toMatchObject([{ code: 'core-contextual-import-limit' }])
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('returns immutable expansion results', async () => {
    const fixture = await createFixture()

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      fixture.options,
    )

    const imported = expansion.styles[0]

    expect(Object.isFrozen(expansion)).toBe(true)
    expect(Object.isFrozen(expansion.styles)).toBe(true)
    expect(Object.isFrozen(expansion.diagnostics)).toBe(true)
    expect(Object.isFrozen(imported)).toBe(true)
    expect(Object.isFrozen(imported?.origin)).toBe(true)
    expect(Object.isFrozen(imported?.importChain)).toBe(true)
    expect(Object.isFrozen(imported?.importChain[0])).toBe(true)
    expect(Object.isFrozen(imported?.result)).toBe(true)
  })
})

describe('Authored contextual import resolution limitations', () => {
  function restrict(embedded: EmbeddedStyleAnalysis): EmbeddedStyleAnalysis {
    return {
      ...embedded,
      block: {
        ...embedded.block,
        resolutionLimitation: {
          reason: 'Authored resource resolution is unsupported.',
          location: embedded.block.location,
        },
      },
    }
  }

  it.each([true, false])(
    'does not access restricted imports when the target is available: %s',
    async (available) => {
      const fixture = await createFixture(available ? [stylesheet] : [])
      const embedded = restrict(fixture.embedded([createImport(component, './shared.css')]))
      const resolveSpecifier = vi.fn(fixture.options.resolveSpecifier)
      const prepareResource = vi.fn(() => Promise.resolve())
      const selectStylingAdapter = vi.fn(() => undefined)

      const expansion = await analyzeImportedStyles(fixture.analyses, [embedded], [], {
        ...fixture.options,
        resolveSpecifier,
        prepareResource,
        selectStylingAdapter,
      })

      expect(resolveSpecifier).not.toHaveBeenCalled()
      expect(prepareResource).not.toHaveBeenCalled()
      expect(selectStylingAdapter).not.toHaveBeenCalled()
      expect(expansion.styles).toEqual([])
      expect(expansion.diagnostics).toEqual([])
    },
  )

  it.each([true, false])(
    'preserves independent import eligibility with restricted origin first: %s',
    async (restrictedFirst) => {
      const fixture = await createFixture()
      const eligible = fixture.embedded([createImport(component, './shared.css')])
      const restricted = restrict(eligible)
      const resolveSpecifier = vi.fn(fixture.options.resolveSpecifier)
      const prepareResource = vi.fn(() => Promise.resolve())

      const expansion = await analyzeImportedStyles(
        fixture.analyses,
        restrictedFirst ? [restricted, eligible] : [eligible, restricted],
        [],
        {
          ...fixture.options,
          resolveSpecifier,
          prepareResource,
        },
      )

      expect(expansion.diagnostics).toEqual([])
      expect(expansion.styles).toHaveLength(1)
      expect(expansion.styles[0]?.origin).toEqual({
        kind: 'embedded',
        importerUri: component.uri,
        block: eligible.block,
      })
      expect(expansion.styles[0]?.targetUri).toBe(stylesheet.uri)
      expect(resolveSpecifier).toHaveBeenCalledTimes(1)
      expect(prepareResource).toHaveBeenCalledExactlyOnceWith('./shared.css', component.uri)
    },
  )

  it('does not confuse applicability with import resolution eligibility', async () => {
    const fixture = await createFixture()
    const embedded = fixture.embedded([createImport(component, './shared.css')])
    const conditional: EmbeddedStyleAnalysis = {
      ...embedded,
      block: {
        ...embedded.block,
        applicability: {
          conditions: [],
          limitations: [
            {
              kind: 'inert',
              reason: 'Authored stylesheet applicability is limited.',
              location: embedded.block.location,
            },
          ],
        },
      },
    }

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [conditional],
      [],
      fixture.options,
    )

    expect(expansion.diagnostics).toEqual([])
    expect(expansion.styles).toHaveLength(1)
    expect(expansion.styles[0]?.origin).toEqual({
      kind: 'embedded',
      importerUri: component.uri,
      block: conditional.block,
    })
    expect(expansion.styles[0]?.targetUri).toBe(stylesheet.uri)
  })

  it('preserves eligible external imports alongside restricted embedded origins', async () => {
    const fixture = await createFixture()
    const embedded = restrict(fixture.embedded([createImport(component, './shared.css')]))
    const external = fixture.external([createImport(stylesheet, './tokens.css')])
    const resolveSpecifier = vi.fn(fixture.options.resolveSpecifier)
    const prepareResource = vi.fn(() => Promise.resolve())

    const expansion = await analyzeImportedStyles(fixture.analyses, [embedded], [external], {
      ...fixture.options,
      resolveSpecifier,
      prepareResource,
    })

    expect(expansion.diagnostics).toEqual([])
    expect(expansion.styles).toHaveLength(1)
    expect(expansion.styles[0]?.origin).toEqual({
      kind: 'external',
      importerUri: component.uri,
      reference: external.reference,
    })
    expect(expansion.styles[0]?.targetUri).toBe(tokens.uri)
    expect(resolveSpecifier).toHaveBeenCalledTimes(1)
    expect(prepareResource).toHaveBeenCalledExactlyOnceWith('./tokens.css', stylesheet.uri)
  })
})

describe('Contextual stylesheet import edge cases', () => {
  it('reports unsupported imported styling languages', async () => {
    const unsupported: SourceDocument = {
      ...stylesheet,
      languageId: 'scss',
    }

    const fixture = await createFixture([unsupported])

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      fixture.options,
    )

    expect(expansion.styles).toEqual([])
    expect(expansion.diagnostics).toMatchObject([
      {
        code: 'core-unsupported-imported-style-language',
        location: { uri: component.uri },
      },
    ])
  })

  it('supports contextual adapters for unregistered styling languages', async () => {
    const document: SourceDocument = {
      ...stylesheet,
      languageId: 'scss',
    }

    const fixture = await createFixture([document])

    const contextual = {
      id: 'test-scss',
      kind: 'styling',
      supportedLanguageIds: ['scss'],
      analyze: vi.fn((source: SourceDocument) => createStylingResult(source)),
    } satisfies StylingAdapter

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      {
        ...fixture.options,
        selectStylingAdapter: () => contextual,
      },
    )

    expect(expansion.diagnostics).toEqual([])
    expect(expansion.styles).toHaveLength(1)
    expect(expansion.styles[0]?.adapterId).toBe(contextual.id)
    expect(expansion.styles[0]?.result.status).toBe('complete')
    expect(contextual.analyze).toHaveBeenCalledWith(document)
  })

  it('preserves failed contextual results without expanding their imports', async () => {
    const fixture = await createFixture()

    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn(() => {
        throw new Error('Unable to analyze imported stylesheet')
      }),
    } satisfies StylingAdapter

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      {
        ...fixture.options,
        selectStylingAdapter: () => contextual,
      },
    )

    expect(expansion.styles).toHaveLength(1)
    expect(expansion.styles[0]?.result.status).toBe('failed')
    expect(expansion.styles[0]?.result.diagnostics).toMatchObject([
      {
        code: 'core-adapter-failed',
        location: { uri: component.uri },
      },
    ])
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
  })

  it('expands imports discovered exclusively by contextual adapters', async () => {
    const fixture = await createFixture()

    const contextual = {
      id: 'contextual-css',
      kind: 'styling',
      supportedLanguageIds: ['css'],
      analyze: vi.fn((document: SourceDocument) => ({
        ...createStylingResult(document),
        imports: document.uri === stylesheet.uri ? [createImport(document, './tokens.css')] : [],
      })),
    } satisfies StylingAdapter

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      {
        ...fixture.options,
        selectStylingAdapter: () => contextual,
      },
    )

    expect(expansion.diagnostics).toEqual([])
    expect(expansion.styles.map(({ targetUri }) => targetUri)).toEqual([stylesheet.uri, tokens.uri])
    expect(expansion.styles[1]?.importChain).toHaveLength(2)
    expect(contextual.analyze).toHaveBeenCalledTimes(2)
  })

  it('skips embedded stylesheets without an originating framework analysis', async () => {
    const fixture = await createFixture()

    const expansion = await analyzeImportedStyles(
      fixture.analyses.filter(({ kind }) => kind !== 'framework'),
      [fixture.embedded([createImport(component, './shared.css')])],
      [],
      fixture.options,
    )

    expect(expansion.styles).toEqual([])
    expect(expansion.diagnostics).toEqual([])
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('skips external stylesheets without an originating framework analysis', async () => {
    const fixture = await createFixture()

    const expansion = await analyzeImportedStyles(
      fixture.analyses.filter(({ kind }) => kind !== 'framework'),
      [],
      [fixture.external([createImport(stylesheet, './tokens.css')])],
      fixture.options,
    )

    expect(expansion.styles).toEqual([])
    expect(expansion.diagnostics).toEqual([])
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(2)
  })

  it('skips failed originating stylesheets', async () => {
    const fixture = await createFixture()

    const embedded = fixture.embedded([createImport(component, './shared.css')])

    const external = fixture.external([createImport(stylesheet, './tokens.css')])

    const expansion = await analyzeImportedStyles(
      fixture.analyses,
      [
        {
          ...embedded,
          result: { ...embedded.result, status: 'failed' },
        },
      ],
      [
        {
          ...external,
          result: { ...external.result, status: 'failed' },
        },
      ],
      fixture.options,
    )

    expect(expansion.styles).toEqual([])
    expect(expansion.diagnostics).toEqual([])
    expect(fixture.styling.analyze).toHaveBeenCalledTimes(2)
  })
})
