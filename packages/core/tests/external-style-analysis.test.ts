import type {
  ExternalStyleReference,
  FrameworkAdapter,
  SourceDocument,
  StylingAdapter,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/adapter-registry.js'
import { analyzeDocument } from '../src/document-analysis.js'
import { analyzeExternalStyles } from '../src/external-style-analysis.js'
import type { ProjectResourceRelationship } from '../src/project-resources.js'
import { createSourceLocationResolver } from '../src/source.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const card: SourceDocument = {
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: './shared.css',
}

const badge: SourceDocument = {
  ...card,
  uri: 'file:///project/Badge.vue',
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

function createReference(document: SourceDocument): ExternalStyleReference {
  const location = createSourceLocationResolver(document)(0, document.content.length)

  return {
    specifier: document.content,
    location,
    specifierLocation: location,
    scopes: [{ kind: 'component', owner: location }],
  }
}

function createRelationship(document: SourceDocument): ProjectResourceRelationship {
  return {
    importerUri: document.uri,
    resource: {
      kind: 'external-style',
      reference: createReference(document),
    },
    target: {
      kind: 'resolved',
      uri: stylesheet.uri,
    },
  }
}

function createStylingAdapter() {
  return {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: vi.fn((document: SourceDocument) => createStylingResult(document)),
  } satisfies StylingAdapter
}

async function createFixture() {
  const framework = {
    id: 'test-vue',
    kind: 'framework',
    supportedLanguageIds: ['vue'],
    analyze: vi.fn((document: SourceDocument) => ({
      ...createFrameworkResult(document),
      externalStyleReferences: [createReference(document)],
    })),
  } satisfies FrameworkAdapter

  const styling = createStylingAdapter()
  const registry = createAdapterRegistry([framework, styling])

  const analyses = await Promise.all([
    analyzeDocument(card, framework),
    analyzeDocument(badge, framework),
    analyzeDocument(stylesheet, styling),
  ])

  const relationships = [createRelationship(card), createRelationship(badge)]

  return {
    registry,
    framework,
    styling,
    analyses,
    relationships,
  }
}

describe('External stylesheet analysis', () => {
  it('interprets a shared stylesheet independently for attributed frameworks', async () => {
    const { registry, styling, analyses } = await createFixture()

    const angular = { ...createStylingAdapter(), id: 'angular-css' }
    const other = { ...createStylingAdapter(), id: 'other-css' }

    const composed = analyses.map((analysis) =>
      analysis.kind === 'framework' ? { ...analysis, adapterId: 'script' } : analysis,
    )

    const relationships: ProjectResourceRelationship[] = [
      {
        importerUri: card.uri,
        resource: {
          kind: 'external-style',
          reference: { ...createReference(card), frameworkId: 'angular' },
        },
        target: { kind: 'resolved', uri: stylesheet.uri },
      },
      {
        importerUri: card.uri,
        resource: {
          kind: 'external-style',
          reference: { ...createReference(card), frameworkId: 'other' },
        },
        target: { kind: 'resolved', uri: stylesheet.uri },
      },
      createRelationship(card),
    ]

    const selectStylingAdapter = vi.fn(
      (
        _importer: SourceDocument,
        _reference: ExternalStyleReference,
        _target: SourceDocument,
        frameworkId: string,
      ) => {
        if (frameworkId === 'angular') return angular
        if (frameworkId === 'other') return other
        return undefined
      },
    )

    const results = await analyzeExternalStyles(composed, relationships, {
      registry,
      selectStylingAdapter,
    })

    expect(selectStylingAdapter.mock.calls.map((call) => call[3])).toEqual([
      'angular',
      'other',
      'script',
    ])
    expect(results.map(({ adapterId }) => adapterId)).toEqual([angular.id, other.id, styling.id])
    expect(results.map(({ reference }) => reference.frameworkId)).toEqual([
      'angular',
      'other',
      undefined,
    ])
    expect(angular.analyze).toHaveBeenCalledTimes(1)
    expect(other.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('reuses standalone analysis with the default styling adapter', async () => {
    const { registry, styling, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry,
    })

    expect(results).toHaveLength(2)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(results.map(({ adapterId }) => adapterId)).toEqual([styling.id, styling.id])
  })

  it('preserves independent component scopes and authored locations', async () => {
    const { registry, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry,
    })

    expect(results.map(({ importerUri }) => importerUri)).toEqual([card.uri, badge.uri])

    for (const [index, document] of [card, badge].entries()) {
      const result = results[index]
      const scopes = createReference(document).scopes

      expect(result?.targetUri).toBe(stylesheet.uri)
      expect(result?.result.documentUri).toBe(stylesheet.uri)
      expect(result?.result.rules[0]?.location.uri).toBe(stylesheet.uri)
      expect(result?.result.rules[0]?.scopes).toEqual(scopes)
      expect(result?.result.classDefinitions[0]?.scopes).toEqual(scopes)
      expect(result?.result.customProperties?.definitions[0]?.context.scopes).toEqual(scopes)
    }

    const standalone = analyses.find((analysis) => analysis.kind === 'styling')

    if (standalone?.kind !== 'styling') {
      throw new Error('Expected standalone styling analysis')
    }

    expect(standalone.result.rules[0]?.scopes).toEqual([{ kind: 'global' }])
  })

  it('shares alternative adapter execution across component references', async () => {
    const { registry, styling, analyses, relationships } = await createFixture()
    const contextual = createStylingAdapter()
    const selectStylingAdapter = vi.fn(() => contextual)

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry,
      selectStylingAdapter,
    })

    expect(results).toHaveLength(2)
    expect(contextual.id).toBe(styling.id)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(selectStylingAdapter).toHaveBeenCalledTimes(2)
    expect(selectStylingAdapter).toHaveBeenCalledWith(
      card,
      createReference(card),
      stylesheet,
      'test-vue',
    )
    expect(results[0]?.result.rules[0]?.scopes).not.toEqual(results[1]?.result.rules[0]?.scopes)
  })

  it('falls back to the registered adapter when contextual selection returns undefined', async () => {
    const { registry, styling, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry,
      selectStylingAdapter: () => undefined,
    })

    expect(results).toHaveLength(2)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(results.every(({ result }) => result.status === 'complete')).toBe(true)
  })

  it('reports unsupported external styling languages without a selected adapter', async () => {
    const { framework, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry: createAdapterRegistry([framework]),
    })

    expect(results).toHaveLength(2)

    for (const [index, document] of [card, badge].entries()) {
      expect(results[index]?.adapterId).toBeNull()
      expect(results[index]?.result).toMatchObject({
        documentUri: stylesheet.uri,
        status: 'failed',
        rules: [],
        classDefinitions: [],
        diagnostics: [
          {
            code: 'core-unsupported-external-style-language',
            severity: 'warning',
            message: 'No styling adapter supports external language: css',
            source: 'core',
            location: createReference(document).location,
          },
        ],
      })
    }
  })

  it('preserves repeated authored reference occurrences', async () => {
    const { registry, styling, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(
      analyses,
      [...relationships, createRelationship(card)],
      { registry },
    )

    expect(results).toHaveLength(3)
    expect(results[0]).toEqual(results[2])
    expect(results[0]).not.toBe(results[2])
    expect(styling.analyze).toHaveBeenCalledTimes(1)
  })

  it('skips unresolved resource relationships', async () => {
    const { registry, analyses } = await createFixture()

    const relationship: ProjectResourceRelationship = {
      ...createRelationship(card),
      target: {
        kind: 'missing',
        uri: stylesheet.uri,
      },
    }

    const results = await analyzeExternalStyles(analyses, [relationship], {
      registry,
    })

    expect(results).toEqual([])
  })

  it('skips relationships whose target analysis is absent', async () => {
    const { registry, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(
      analyses.filter(({ document }) => document.uri !== stylesheet.uri),
      relationships,
      { registry },
    )

    expect(results).toEqual([])
  })

  it('skips non-stylesheet resource references', async () => {
    const { registry, analyses } = await createFixture()
    const location = createReference(card).location

    const relationship: ProjectResourceRelationship = {
      importerUri: card.uri,
      resource: {
        kind: 'external-template',
        reference: {
          specifier: './template.html',
          location,
          specifierLocation: location,
          component: location,
        },
      },
      target: {
        kind: 'resolved',
        uri: 'file:///project/template.html',
      },
    }

    expect(await analyzeExternalStyles(analyses, [relationship], { registry })).toEqual([])
  })

  it('normalizes contextual adapter execution failures', async () => {
    const { registry, analyses, relationships } = await createFixture()
    const contextual = createStylingAdapter()

    contextual.analyze.mockImplementation(() => {
      throw new Error('Contextual analysis failed')
    })

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry,
      selectStylingAdapter: () => contextual,
    })

    expect(results).toHaveLength(2)
    expect(contextual.analyze).toHaveBeenCalledTimes(1)
    expect(results[0]?.result.status).toBe('failed')
    expect(results[0]?.result.diagnostics[0]).toMatchObject({
      code: 'core-adapter-failed',
      location: { uri: card.uri },
    })
    expect(results[1]?.result.diagnostics[0]).toMatchObject({
      code: 'core-adapter-failed',
      location: { uri: badge.uri },
    })
  })

  it.each([new Error('Contextual selection failed'), 'Contextual selection failed'])(
    'isolates contextual selector failures from other references (%s)',
    async (failure) => {
      const { registry, analyses, relationships } = await createFixture()

      const results = await analyzeExternalStyles(analyses, relationships, {
        registry,
        selectStylingAdapter: (importer) => {
          if (importer.uri === card.uri) {
            throw failure
          }

          return undefined
        },
      })

      expect(results[0]?.adapterId).toBeNull()
      expect(results[0]?.result.status).toBe('failed')
      expect(results[0]?.result.diagnostics[0]).toMatchObject({
        code: 'core-external-style-analysis-failed',
        message: 'Contextual selection failed',
        location: { uri: card.uri },
      })
      expect(results[1]?.result.status).toBe('complete')
    },
  )

  it('returns immutable analysis results', async () => {
    const { registry, analyses, relationships } = await createFixture()

    const results = await analyzeExternalStyles(analyses, relationships, {
      registry,
    })

    expect(Object.isFrozen(results)).toBe(true)
    expect(Object.isFrozen(results[0])).toBe(true)
    expect(Object.isFrozen(results[0]?.result)).toBe(true)
    expect(Object.isFrozen(results[0]?.result.rules)).toBe(true)
    expect(Object.isFrozen(results[0]?.result.rules[0]?.scopes)).toBe(true)
  })
})
