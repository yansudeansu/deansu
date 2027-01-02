import type {
  ExternalTemplateAnalyzer,
  ExternalTemplateReference,
  FrameworkAdapter,
  SourceDocument,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/adapter-registry.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import { analyzeExternalTemplates } from '../src/external-template-analysis.js'
import type { ProjectResourceRelationship } from '../src/project-resources.js'
import { createSourceDocumentIndex } from '../src/source-document-index.js'
import { createSourceLocationResolver } from '../src/source.js'
import { createFrameworkResult } from './fixtures/document-analysis.js'

const component: SourceDocument = {
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: 'card',
}

const template: SourceDocument = {
  uri: 'file:///project/card.html',
  languageId: 'html',
  content: 'card',
}

const componentLocation = createSourceLocationResolver(component)(0, 4)
const templateLocation = createSourceLocationResolver(template)(0, 4)

const reference: ExternalTemplateReference = {
  specifier: './card.html',
  location: componentLocation,
  specifierLocation: componentLocation,
  component: componentLocation,
}

const relationship: ProjectResourceRelationship = {
  importerUri: component.uri,
  resource: {
    kind: 'external-template',
    reference,
  },
  target: {
    kind: 'resolved',
    uri: template.uri,
  },
}

const componentAnalysis: DocumentAnalysis = {
  kind: 'framework',
  adapterId: 'test-vue',
  document: component,
  result: createFrameworkResult(component),
}

function createFixture() {
  const analyze = vi.fn<ExternalTemplateAnalyzer['analyze']>((document, templateReference) => ({
    documentUri: document.uri,
    status: 'complete',
    diagnostics: [],
    classReferences: [
      {
        kind: 'static',
        name: document.content,
        location: createSourceLocationResolver(document)(0, document.content.length),
        component: templateReference.component,
      },
    ],
    elements: [],
  }))

  const adapter: FrameworkAdapter = {
    id: 'test-vue',
    kind: 'framework',
    supportedLanguageIds: ['vue'],
    analyze: (document) => createFrameworkResult(document),
    externalTemplates: {
      supportedLanguageIds: ['html'],
      analyze,
    },
  }

  const provider = createSourceDocumentIndex()
  provider.register(component)
  provider.register(template)

  const registry = createAdapterRegistry([adapter])

  return {
    adapter,
    analyze,
    provider,
    registry,
    options: { registry, provider },
  }
}

describe('External template analysis', () => {
  describe('composed framework dispatch', () => {
    function createComposedFixture() {
      const fixture = createFixture()

      const externalTemplates: ExternalTemplateAnalyzer = {
        supportedLanguageIds: ['html'],
        analyze: fixture.analyze,
      }

      const lookup = vi.fn((frameworkId: string) =>
        frameworkId === 'angular' ? { externalTemplates } : undefined,
      )

      const adapter: FrameworkAdapter = {
        id: 'script',
        kind: 'framework',
        supportedLanguageIds: ['typescript'],
        analyze: fixture.adapter.analyze,
        getFrameworkCapabilities: lookup,
      }

      const importer: SourceDocument = {
        ...component,
        languageId: 'typescript',
      }

      const analysis: DocumentAnalysis = {
        ...componentAnalysis,
        adapterId: adapter.id,
        document: importer,
      }

      return {
        ...fixture,
        lookup,
        importer,
        analysis,
        options: {
          ...fixture.options,
          registry: createAdapterRegistry([adapter]),
        },
      }
    }

    it('dispatches attributed references to their originating framework', async () => {
      const fixture = createComposedFixture()
      const attributedReference = {
        ...reference,
        frameworkId: 'angular',
      }

      const results = await analyzeExternalTemplates(
        [fixture.analysis],
        [
          {
            ...relationship,
            resource: {
              kind: 'external-template',
              reference: attributedReference,
            },
          },
        ],
        fixture.options,
      )

      expect(fixture.lookup).toHaveBeenCalledExactlyOnceWith('angular')
      expect(fixture.analyze).toHaveBeenCalledExactlyOnceWith(template, attributedReference, {
        importer: fixture.importer,
      })

      expect(results[0]).toMatchObject({
        adapterId: 'script',
        reference: { frameworkId: 'angular' },
        result: {
          status: 'complete',
          classReferences: [
            {
              name: 'card',
              frameworkId: 'angular',
            },
          ],
        },
      })
    })

    it('does not substitute capabilities for unknown framework identities', async () => {
      const fixture = createComposedFixture()

      const results = await analyzeExternalTemplates(
        [fixture.analysis],
        [
          {
            ...relationship,
            resource: {
              kind: 'external-template',
              reference: { ...reference, frameworkId: 'unknown' },
            },
          },
        ],
        fixture.options,
      )

      expect(fixture.lookup).toHaveBeenCalledExactlyOnceWith('unknown')
      expect(fixture.analyze).not.toHaveBeenCalled()
      expect(results[0]).toMatchObject({
        adapterId: null,
        result: {
          status: 'failed',
          diagnostics: [{ code: 'core-external-template-unsupported' }],
        },
      })
    })

    it('does not assign framework semantics to unattributed references', async () => {
      const fixture = createComposedFixture()

      const results = await analyzeExternalTemplates(
        [fixture.analysis],
        [relationship],
        fixture.options,
      )

      expect(fixture.lookup).not.toHaveBeenCalled()
      expect(fixture.analyze).not.toHaveBeenCalled()
      expect(results[0]?.result.status).toBe('failed')
      expect(results[0]?.result.diagnostics[0]?.code).toBe('core-external-template-unsupported')
    })
  })

  it('returns no results when no relationships exist', async () => {
    const fixture = createFixture()

    expect(await analyzeExternalTemplates([componentAnalysis], [], fixture.options)).toEqual([])
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('uses the owning framework without a standalone template adapter', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    expect(fixture.registry.select('html')).toBeUndefined()
    expect(fixture.analyze).toHaveBeenCalledExactlyOnceWith(template, reference, {
      importer: component,
    })
    expect(Object.isFrozen(fixture.analyze.mock.calls[0]?.[2])).toBe(true)

    expect(results).toEqual([
      {
        importerUri: component.uri,
        reference,
        targetUri: template.uri,
        adapterId: 'test-vue',
        result: {
          documentUri: template.uri,
          status: 'complete',
          diagnostics: [],
          classReferences: [
            {
              kind: 'static',
              name: 'card',
              location: templateLocation,
              component: componentLocation,
            },
          ],
          elements: [],
        },
      },
    ])
  })

  it('uses the analyzed importer rather than a replacement provider document', async () => {
    const fixture = createFixture()

    fixture.provider.register({
      ...component,
      content: 'replacement component content',
    })

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    expect(results[0]?.result.status).toBe('complete')
    expect(fixture.analyze.mock.calls[0]?.[2]?.importer).toBe(componentAnalysis.document)
    expect(fixture.analyze.mock.calls[0]?.[2]?.importer.content).toBe(component.content)
  })

  it('ignores unresolved template relationships', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [
        {
          ...relationship,
          target: { kind: 'missing', uri: template.uri },
        },
        {
          ...relationship,
          target: { kind: 'unsupported' },
        },
      ],
      fixture.options,
    )

    expect(results).toEqual([])
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('ignores non-template relationships', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [
        {
          ...relationship,
          resource: {
            kind: 'external-style',
            reference: {
              specifier: './card.css',
              location: componentLocation,
              specifierLocation: componentLocation,
              scopes: [{ kind: 'global' }],
            },
          },
        },
      ],
      fixture.options,
    )

    expect(results).toEqual([])
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('ignores missing importer analyses', async () => {
    const fixture = createFixture()

    expect(await analyzeExternalTemplates([], [relationship], fixture.options)).toEqual([])
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('ignores failed importer analyses', async () => {
    const fixture = createFixture()

    const failed: DocumentAnalysis = {
      ...componentAnalysis,
      kind: 'framework',
      result: createFrameworkResult(component, 'failed'),
    }

    expect(await analyzeExternalTemplates([failed], [relationship], fixture.options)).toEqual([])
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('reports unavailable template documents', async () => {
    const fixture = createFixture()
    fixture.provider.remove(template.uri)

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    expect(results[0]).toMatchObject({
      adapterId: null,
      result: {
        status: 'failed',
        classReferences: [],
        diagnostics: [
          {
            code: 'core-external-template-unavailable',
            severity: 'warning',
            location: componentLocation,
          },
        ],
      },
    })
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('reports missing framework adapters', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates([componentAnalysis], [relationship], {
      ...fixture.options,
      registry: createAdapterRegistry(),
    })

    expect(results[0]).toMatchObject({
      adapterId: null,
      result: {
        status: 'failed',
        diagnostics: [{ code: 'core-external-template-unsupported' }],
      },
    })
  })

  it('reports frameworks without external template capabilities', async () => {
    const fixture = createFixture()

    const adapter: FrameworkAdapter = {
      id: fixture.adapter.id,
      kind: 'framework',
      supportedLanguageIds: ['vue'],
      analyze: fixture.adapter.analyze,
    }

    const results = await analyzeExternalTemplates([componentAnalysis], [relationship], {
      ...fixture.options,
      registry: createAdapterRegistry([adapter]),
    })

    expect(results[0]).toMatchObject({
      adapterId: null,
      result: {
        status: 'failed',
        diagnostics: [{ code: 'core-external-template-unsupported' }],
      },
    })
  })

  it('rejects unsupported target languages', async () => {
    const fixture = createFixture()

    fixture.provider.register({
      ...template,
      languageId: 'pug',
    })

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    expect(results[0]).toMatchObject({
      adapterId: 'test-vue',
      result: {
        status: 'failed',
        diagnostics: [{ code: 'core-unsupported-external-template-language' }],
      },
    })
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('rejects explicit template language mismatches', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [
        {
          ...relationship,
          resource: {
            kind: 'external-template',
            reference: { ...reference, languageId: 'pug' },
          },
        },
      ],
      fixture.options,
    )

    expect(results[0]?.result.status).toBe('failed')
    expect(results[0]?.result.diagnostics[0]?.code).toBe(
      'core-unsupported-external-template-language',
    )
    expect(fixture.analyze).not.toHaveBeenCalled()
  })

  it('accepts matching explicit template languages', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [
        {
          ...relationship,
          resource: {
            kind: 'external-template',
            reference: { ...reference, languageId: 'html' },
          },
        },
      ],
      fixture.options,
    )

    expect(results[0]?.result.status).toBe('complete')
    expect(fixture.analyze).toHaveBeenCalledTimes(1)
  })

  it.each([new Error('Template failure'), 'Template failure'])(
    'reports adapter exceptions: %s',
    async (error) => {
      const fixture = createFixture()

      fixture.analyze.mockRejectedValueOnce(error)

      const results = await analyzeExternalTemplates(
        [componentAnalysis],
        [relationship],
        fixture.options,
      )

      expect(results[0]).toMatchObject({
        adapterId: 'test-vue',
        result: {
          status: 'failed',
          classReferences: [],
          diagnostics: [
            {
              code: 'core-external-template-analysis-failed',
              severity: 'error',
              message: 'Template failure',
              location: componentLocation,
            },
          ],
        },
      })
    },
  )

  it('rejects results belonging to another document', async () => {
    const fixture = createFixture()

    fixture.analyze.mockResolvedValueOnce({
      documentUri: component.uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
    })

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    expect(results[0]?.result.status).toBe('failed')
    expect(results[0]?.result.diagnostics[0]?.code).toBe('core-external-template-analysis-failed')
  })

  it('preserves diagnostic locations and supplies missing locations', async () => {
    const fixture = createFixture()

    fixture.analyze.mockResolvedValueOnce({
      documentUri: template.uri,
      status: 'partial',
      diagnostics: [
        {
          code: 'test-located',
          severity: 'warning',
          message: 'Located diagnostic',
          source: 'test',
          location: templateLocation,
        },
        {
          code: 'test-unlocated',
          severity: 'warning',
          message: 'Unlocated diagnostic',
          source: 'test',
        },
      ],
      classReferences: [],
    })

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    expect(results[0]?.result.status).toBe('partial')
    expect(results[0]?.result.diagnostics.map(({ location }) => location)).toEqual([
      templateLocation,
      componentLocation,
    ])
  })

  it('preserves independent ownership for shared templates', async () => {
    const fixture = createFixture()

    const badge = {
      ...component,
      uri: 'file:///project/Badge.vue',
    }

    const badgeLocation = createSourceLocationResolver(badge)(0, 4)

    const badgeAnalysis: DocumentAnalysis = {
      ...componentAnalysis,
      kind: 'framework',
      document: badge,
      result: createFrameworkResult(badge),
    }

    const results = await analyzeExternalTemplates(
      [componentAnalysis, badgeAnalysis],
      [
        relationship,
        {
          ...relationship,
          importerUri: badge.uri,
          resource: {
            kind: 'external-template',
            reference: {
              ...reference,
              location: badgeLocation,
              specifierLocation: badgeLocation,
              component: badgeLocation,
            },
          },
        },
      ],
      fixture.options,
    )

    expect(results).toHaveLength(2)
    expect(results.map(({ importerUri }) => importerUri)).toEqual([component.uri, badge.uri])
    expect(results[0]?.result.classReferences[0]?.component).toEqual(componentLocation)
    expect(results[1]?.result.classReferences[0]?.component).toEqual(badgeLocation)
    expect(fixture.analyze).toHaveBeenCalledTimes(2)
    expect(fixture.analyze.mock.calls[0]?.[2]?.importer).toBe(componentAnalysis.document)
    expect(fixture.analyze.mock.calls[1]?.[2]?.importer).toBe(badgeAnalysis.document)
  })

  it('preserves successful siblings when contextual analysis fails', async () => {
    const fixture = createFixture()

    fixture.analyze.mockRejectedValueOnce(new Error('Template failure'))

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship, relationship],
      fixture.options,
    )

    expect(results.map(({ result }) => result.status)).toEqual(['failed', 'complete'])
  })

  it('returns immutable contextual findings', async () => {
    const fixture = createFixture()

    const results = await analyzeExternalTemplates(
      [componentAnalysis],
      [relationship],
      fixture.options,
    )

    const result = results[0]?.result
    const classReference = result?.classReferences[0]

    expect(Object.isFrozen(results)).toBe(true)
    expect(Object.isFrozen(results[0])).toBe(true)
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result?.diagnostics)).toBe(true)
    expect(Object.isFrozen(result?.elements)).toBe(true)
    expect(Object.isFrozen(result?.classReferences)).toBe(true)
    expect(Object.isFrozen(classReference)).toBe(true)
    expect(Object.isFrozen(classReference?.location)).toBe(true)
    expect(Object.isFrozen(classReference?.component)).toBe(true)
  })
})
