import type {
  ExternalStyleReference,
  ExternalTemplateReference,
  SourceDocument,
  StylesheetImport,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/adapter-registry.js'
import type { DocumentProvider } from '@deansu/contracts'
import type { ResourceSpecifierResolver } from '../src/resource-resolution.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import {
  collectProjectResourceDiagnostics,
  discoverProjectResourceRelationships,
} from '../src/project-resources.js'
import { createSourceDocumentIndex } from '../src/source-document-index.js'
import { createSourceLocationResolver } from '../src/source.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const component: SourceDocument = {
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: 'card',
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

const template: SourceDocument = {
  uri: 'file:///project/card.html',
  languageId: 'html',
  content: 'card',
}

const location = createSourceLocationResolver(component)(0, 4)
const stylesheetLocation = createSourceLocationResolver(stylesheet)(0, 4)

const styleReference: ExternalStyleReference = {
  specifier: './shared.css',
  location,
  specifierLocation: location,
  scopes: [{ kind: 'component', owner: location }],
}

const templateReference: ExternalTemplateReference = {
  specifier: './card.html',
  location,
  specifierLocation: location,
  component: location,
}

const stylesheetImport: StylesheetImport = {
  specifier: './shared.css',
  location,
  specifierLocation: location,
  placement: 'leading',
}

function createComponentAnalysis(
  styles: readonly ExternalStyleReference[] = [],
  templates: readonly ExternalTemplateReference[] = [],
): DocumentAnalysis {
  return {
    kind: 'framework',
    adapterId: 'vue',
    document: component,
    result: {
      ...createFrameworkResult(component),
      externalStyleReferences: styles,
      externalTemplateReferences: templates,
    },
  }
}

function createStylesheetAnalysis(imports: readonly StylesheetImport[] = []): DocumentAnalysis {
  return {
    kind: 'styling',
    adapterId: 'css',
    document: stylesheet,
    result: {
      ...createStylingResult(stylesheet),
      imports,
    },
  }
}

function createTemplateAnalysis(): DocumentAnalysis {
  return {
    kind: 'framework',
    adapterId: 'html',
    document: template,
    result: createFrameworkResult(template),
  }
}

function createProvider() {
  const provider = createSourceDocumentIndex()

  for (const document of [component, stylesheet, template]) {
    provider.register(document)
  }

  return provider
}

const resolveSpecifier: ResourceSpecifierResolver = (specifier) => {
  switch (specifier) {
    case './shared.css':
      return { kind: 'resolved', uri: stylesheet.uri }
    case './card.html':
      return { kind: 'resolved', uri: template.uri }
    case './missing.css':
      return { kind: 'resolved', uri: 'file:///project/missing.css' }
    default:
      return { kind: 'unsupported' }
  }
}

const registry = createAdapterRegistry([
  {
    id: 'css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: createStylingResult,
  },
])

function resolveProjectResources(
  analyses: readonly DocumentAnalysis[],
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
  provider: DocumentProvider,
  resolveSpecifier: ResourceSpecifierResolver,
) {
  const relationships = discoverProjectResourceRelationships(
    analyses,
    embeddedStyles,
    provider,
    resolveSpecifier,
    registry,
  )

  return {
    relationships,
    diagnostics: collectProjectResourceDiagnostics(relationships),
  }
}

describe('Project resource resolution', () => {
  it('returns empty relationships when no references exist', () => {
    const result = resolveProjectResources(
      [createComponentAnalysis(), createStylesheetAnalysis()],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('accepts standalone stylesheets without import discovery', () => {
    const stylingResult = { ...createStylingResult(stylesheet) }
    delete stylingResult.imports

    expect(stylingResult).not.toHaveProperty('imports')

    const analysis: DocumentAnalysis = {
      kind: 'styling',
      adapterId: 'css',
      document: stylesheet,
      result: stylingResult,
    }

    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources([analysis], [], createProvider(), resolver)

    expect(result.relationships).toEqual([])
    expect(result.diagnostics).toEqual([])
    expect(resolver).not.toHaveBeenCalled()
  })

  it('accepts embedded stylesheets without import discovery', () => {
    const stylingResult = { ...createStylingResult(component) }
    delete stylingResult.imports

    expect(stylingResult).not.toHaveProperty('imports')

    const embedded: EmbeddedStyleAnalysis = {
      adapterId: 'css',
      block: {
        languageId: 'css',
        location,
        scopes: styleReference.scopes,
      },
      result: stylingResult,
    }

    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources(
      [createComponentAnalysis()],
      [embedded],
      createProvider(),
      resolver,
    )

    expect(result.relationships).toEqual([])
    expect(result.diagnostics).toEqual([])
    expect(resolver).not.toHaveBeenCalled()
  })

  it('resolves external styles and templates with their authored context', () => {
    const result = resolveProjectResources(
      [
        createComponentAnalysis([styleReference], [templateReference]),
        createStylesheetAnalysis(),
        createTemplateAnalysis(),
      ],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships).toEqual([
      {
        importerUri: component.uri,
        resource: {
          kind: 'external-style',
          reference: styleReference,
        },
        target: {
          kind: 'resolved',
          uri: stylesheet.uri,
        },
      },
      {
        importerUri: component.uri,
        resource: {
          kind: 'external-template',
          reference: templateReference,
        },
        target: {
          kind: 'resolved',
          uri: template.uri,
        },
      },
    ])
    expect(result.diagnostics).toEqual([])
  })

  it('preserves repeated references and distinct scopes', () => {
    const globalReference: ExternalStyleReference = {
      ...styleReference,
      scopes: [{ kind: 'global' }],
    }

    const result = resolveProjectResources(
      [createComponentAnalysis([styleReference, globalReference]), createStylesheetAnalysis()],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships).toHaveLength(2)
    expect(result.relationships.map(({ target }) => target)).toEqual([
      { kind: 'resolved', uri: stylesheet.uri },
      { kind: 'resolved', uri: stylesheet.uri },
    ])
    expect(result.relationships.map(({ resource }) => resource)).toEqual([
      { kind: 'external-style', reference: styleReference },
      { kind: 'external-style', reference: globalReference },
    ])
  })

  it.each([
    {
      specifier: './missing.css',
      target: {
        kind: 'missing',
        uri: 'file:///project/missing.css',
      },
    },
    {
      specifier: 'https://example.com/styles.css',
      target: { kind: 'unsupported' },
    },
    {
      specifier: './card.html',
      target: {
        kind: 'incompatible',
        uri: template.uri,
      },
    },
  ])('reports unresolved resource $specifier', ({ specifier, target }) => {
    const result = resolveProjectResources(
      [
        createComponentAnalysis([{ ...styleReference, specifier }]),
        createStylesheetAnalysis(),
        createTemplateAnalysis(),
      ],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual(target)
    expect(result.diagnostics).toEqual([
      {
        code: `core-resource-${target.kind}`,
        severity: 'warning',
        message: `Resource ${target.kind}: ${specifier}`,
        source: 'core',
        location,
      },
    ])
  })

  it('rejects explicit language mismatches', () => {
    const result = resolveProjectResources(
      [
        createComponentAnalysis([{ ...styleReference, languageId: 'scss' }]),
        createStylesheetAnalysis(),
      ],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'incompatible',
      uri: stylesheet.uri,
    })
  })

  it('accepts matching explicit languages', () => {
    const result = resolveProjectResources(
      [
        createComponentAnalysis([{ ...styleReference, languageId: 'css' }]),
        createStylesheetAnalysis(),
      ],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: stylesheet.uri,
    })
    expect(result.diagnostics).toEqual([])
  })

  it('reports existing documents without analysis as unavailable', () => {
    const result = resolveProjectResources(
      [createComponentAnalysis([styleReference])],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'unavailable',
      uri: stylesheet.uri,
    })
    expect(result.diagnostics[0]?.code).toBe('core-resource-unavailable')
  })

  it('distinguishes unsupported stylesheet languages from unavailable analyses', () => {
    const provider = createProvider()
    provider.register({
      ...stylesheet,
      languageId: 'scss',
    })

    const result = resolveProjectResources(
      [createComponentAnalysis([styleReference])],
      [],
      provider,
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'unsupported-language',
      uri: stylesheet.uri,
      languageId: 'scss',
    })

    expect(result.diagnostics[0]).toMatchObject({
      code: 'core-resource-unsupported-language',
      message: 'Unsupported stylesheet language (scss): ./shared.css',
      severity: 'warning',
      location,
    })
  })

  it('prioritizes explicit language mismatches over unsupported languages', () => {
    const provider = createProvider()
    provider.register({
      ...stylesheet,
      languageId: 'scss',
    })

    const result = resolveProjectResources(
      [createComponentAnalysis([{ ...styleReference, languageId: 'css' }])],
      [],
      provider,
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'incompatible',
      uri: stylesheet.uri,
    })

    expect(result.diagnostics[0]?.code).toBe('core-resource-incompatible')
  })

  it('reports failed target analyses as unavailable', () => {
    const failed: DocumentAnalysis = {
      kind: 'styling',
      adapterId: 'css',
      document: stylesheet,
      result: createStylingResult(stylesheet, 'failed'),
    }

    const result = resolveProjectResources(
      [createComponentAnalysis([styleReference]), failed],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'unavailable',
      uri: stylesheet.uri,
    })
  })

  it('ignores references from failed importer analyses', () => {
    const failed: DocumentAnalysis = {
      kind: 'framework',
      adapterId: 'vue',
      document: component,
      result: {
        ...createFrameworkResult(component, 'failed'),
        externalStyleReferences: [styleReference],
      },
    }

    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources(
      [failed, createStylesheetAnalysis()],
      [],
      createProvider(),
      resolver,
    )

    expect(result.relationships).toEqual([])
    expect(result.diagnostics).toEqual([])
    expect(resolver).not.toHaveBeenCalled()
  })

  it('preserves standalone imports regardless of cascade support', () => {
    const imports: readonly StylesheetImport[] = [
      {
        ...stylesheetImport,
        location: stylesheetLocation,
        specifierLocation: stylesheetLocation,
      },
      {
        ...stylesheetImport,
        location: stylesheetLocation,
        specifierLocation: stylesheetLocation,
        placement: 'late',
        modifiers: 'screen',
      },
    ]

    const result = resolveProjectResources(
      [createStylesheetAnalysis(imports)],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships.map(({ resource }) => resource)).toEqual(
      imports.map((reference) => ({
        kind: 'stylesheet-import',
        reference,
        scopes: [{ kind: 'global' }],
      })),
    )
    expect(result.relationships).toHaveLength(2)
  })

  it('resolves embedded imports relative to the original component', () => {
    const embedded: EmbeddedStyleAnalysis = {
      adapterId: 'css',
      block: {
        languageId: 'css',
        location,
        scopes: styleReference.scopes,
      },
      result: {
        ...createStylingResult(component),
        imports: [stylesheetImport],
      },
    }

    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources(
      [createComponentAnalysis(), createStylesheetAnalysis()],
      [embedded],
      createProvider(),
      resolver,
    )

    expect(resolver).toHaveBeenCalledExactlyOnceWith('./shared.css', component.uri)
    expect(result.relationships).toEqual([
      {
        importerUri: component.uri,
        resource: {
          kind: 'stylesheet-import',
          reference: stylesheetImport,
          scopes: styleReference.scopes,
        },
        target: {
          kind: 'resolved',
          uri: stylesheet.uri,
        },
      },
    ])
  })

  it('ignores failed and unrelated embedded analyses', () => {
    const failed: EmbeddedStyleAnalysis = {
      adapterId: 'css',
      block: {
        languageId: 'css',
        location,
        scopes: styleReference.scopes,
      },
      result: {
        ...createStylingResult(component, 'failed'),
        imports: [stylesheetImport],
      },
    }

    const unrelated: EmbeddedStyleAnalysis = {
      ...failed,
      block: {
        ...failed.block,
        location: stylesheetLocation,
      },
      result: {
        ...createStylingResult(stylesheet),
        imports: [stylesheetImport],
      },
    }

    const result = resolveProjectResources(
      [createComponentAnalysis()],
      [failed, unrelated],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('orders framework resource occurrences by source location', () => {
    const earlier = createSourceLocationResolver(component)(0, 1)
    const later = createSourceLocationResolver(component)(2, 4)

    const result = resolveProjectResources(
      [
        createComponentAnalysis(
          [{ ...styleReference, location: later }],
          [{ ...templateReference, location: earlier }],
        ),
        createStylesheetAnalysis(),
        createTemplateAnalysis(),
      ],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships.map(({ resource }) => resource.kind)).toEqual([
      'external-template',
      'external-style',
    ])
  })

  it('freezes relationship containers and diagnostics', () => {
    const result = resolveProjectResources(
      [createComponentAnalysis([{ ...styleReference, specifier: './missing.css' }])],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(Object.isFrozen(result.relationships)).toBe(true)
    expect(Object.isFrozen(result.relationships[0])).toBe(true)
    expect(Object.isFrozen(result.relationships[0]?.resource)).toBe(true)
    expect(Object.isFrozen(result.relationships[0]?.target)).toBe(true)
    expect(Object.isFrozen(result.diagnostics)).toBe(true)
    expect(Object.isFrozen(result.diagnostics[0])).toBe(true)
  })
})

describe('External template resource resolution', () => {
  it('resolves templates without standalone document analysis', () => {
    const result = resolveProjectResources(
      [createComponentAnalysis([], [templateReference])],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: template.uri,
    })
    expect(result.diagnostics).toEqual([])
  })

  it('resolves templates independently of failed standalone analysis', () => {
    const failed: DocumentAnalysis = {
      kind: 'framework',
      adapterId: 'html',
      document: template,
      result: createFrameworkResult(template, 'failed'),
    }

    const result = resolveProjectResources(
      [createComponentAnalysis([], [templateReference]), failed],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: template.uri,
    })
    expect(result.diagnostics).toEqual([])
  })

  it('accepts matching explicit template languages', () => {
    const result = resolveProjectResources(
      [createComponentAnalysis([], [{ ...templateReference, languageId: 'html' }])],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'resolved',
      uri: template.uri,
    })
    expect(result.diagnostics).toEqual([])
  })

  it('rejects explicit template language mismatches', () => {
    const result = resolveProjectResources(
      [createComponentAnalysis([], [{ ...templateReference, languageId: 'pug' }])],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'incompatible',
      uri: template.uri,
    })
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-resource-incompatible',
        severity: 'warning',
        location,
      },
    ])
  })

  it('reports missing external template documents', () => {
    const provider = createProvider()
    provider.remove(template.uri)

    const result = resolveProjectResources(
      [createComponentAnalysis([], [templateReference])],
      [],
      provider,
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'missing',
      uri: template.uri,
    })
    expect(result.diagnostics[0]?.code).toBe('core-resource-missing')
  })

  it('reports unsupported external template specifiers', () => {
    const result = resolveProjectResources(
      [
        createComponentAnalysis(
          [],
          [
            {
              ...templateReference,
              specifier: 'https://example.com/template.html',
            },
          ],
        ),
      ],
      [],
      createProvider(),
      resolveSpecifier,
    )

    expect(result.relationships[0]?.target).toEqual({
      kind: 'unsupported',
    })
    expect(result.diagnostics[0]?.code).toBe('core-resource-unsupported')
  })
})

describe('Authored resource resolution limitations', () => {
  const limitation = {
    reason: 'Authored resource resolution is unsupported.',
    location: createSourceLocationResolver(component)(0, 1),
  }

  const restrictedReference: ExternalStyleReference = {
    ...styleReference,
    resolutionLimitation: limitation,
  }

  const expectedDiagnostic = {
    code: 'core-resource-unsupported',
    severity: 'warning',
    message: `Resource unsupported: ./shared.css (${limitation.reason})`,
    source: 'core',
    location: limitation.location,
  }

  function createObservedProvider() {
    return {
      get: vi.fn(() => stylesheet),
      list: vi.fn(() => [stylesheet]),
      isExcluded: vi.fn(() => false),
    }
  }

  it('preserves restricted external stylesheet relationships without resource access', () => {
    const provider = createObservedProvider()
    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources(
      [createComponentAnalysis([restrictedReference]), createStylesheetAnalysis()],
      [],
      provider,
      resolver,
    )

    expect(result.relationships).toEqual([
      {
        importerUri: component.uri,
        resource: {
          kind: 'external-style',
          reference: restrictedReference,
        },
        target: { kind: 'unsupported' },
      },
    ])

    expect(result.diagnostics).toEqual([expectedDiagnostic])
    expect(resolver).not.toHaveBeenCalled()
    expect(provider.get).not.toHaveBeenCalled()
    expect(provider.list).not.toHaveBeenCalled()
    expect(provider.isExcluded).not.toHaveBeenCalled()
  })

  it('preserves embedded import limitations without resource access', () => {
    const provider = createObservedProvider()
    const resolver = vi.fn(resolveSpecifier)

    const embedded: EmbeddedStyleAnalysis = {
      adapterId: 'css',
      block: {
        languageId: 'css',
        location,
        scopes: styleReference.scopes,
        resolutionLimitation: limitation,
      },
      result: {
        ...createStylingResult(component),
        imports: [stylesheetImport],
      },
    }

    const result = resolveProjectResources(
      [createComponentAnalysis(), createStylesheetAnalysis()],
      [embedded],
      provider,
      resolver,
    )

    expect(result.relationships).toEqual([
      {
        importerUri: component.uri,
        resource: {
          kind: 'stylesheet-import',
          reference: stylesheetImport,
          scopes: styleReference.scopes,
          resolutionLimitation: limitation,
        },
        target: { kind: 'unsupported' },
      },
    ])

    expect(result.diagnostics).toEqual([expectedDiagnostic])
    expect(resolver).not.toHaveBeenCalled()
    expect(provider.get).not.toHaveBeenCalled()
    expect(provider.list).not.toHaveBeenCalled()
    expect(provider.isExcluded).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    'preserves independent occurrence eligibility with restricted occurrence first: %s',
    (restrictedFirst) => {
      const provider = createObservedProvider()
      const resolver = vi.fn(resolveSpecifier)

      const references = restrictedFirst
        ? [restrictedReference, styleReference]
        : [styleReference, restrictedReference]

      const result = resolveProjectResources(
        [createComponentAnalysis(references), createStylesheetAnalysis()],
        [],
        provider,
        resolver,
      )

      const resolved = {
        kind: 'resolved',
        uri: stylesheet.uri,
      }

      const unsupported = { kind: 'unsupported' }

      expect(result.relationships.map(({ target }) => target)).toEqual(
        restrictedFirst ? [unsupported, resolved] : [resolved, unsupported],
      )

      expect(result.relationships.map(({ resource }) => resource)).toEqual(
        references.map((reference) => ({
          kind: 'external-style',
          reference,
        })),
      )

      expect(result.diagnostics).toEqual([expectedDiagnostic])

      expect(resolver).toHaveBeenCalledExactlyOnceWith('./shared.css', component.uri)

      expect(provider.get).toHaveBeenCalledExactlyOnceWith(stylesheet.uri)
    },
  )

  it('does not confuse stylesheet applicability with resolution eligibility', () => {
    const reference: ExternalStyleReference = {
      ...styleReference,
      applicability: {
        conditions: [
          {
            kind: 'media',
            text: 'print',
            mediaType: 'print',
            location,
          },
        ],
        limitations: [
          {
            kind: 'disabled',
            reason: 'The stylesheet is authored as disabled.',
            location,
          },
        ],
      },
    }

    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources(
      [createComponentAnalysis([reference]), createStylesheetAnalysis()],
      [],
      createProvider(),
      resolver,
    )

    expect(result.relationships).toEqual([
      {
        importerUri: component.uri,
        resource: {
          kind: 'external-style',
          reference,
        },
        target: {
          kind: 'resolved',
          uri: stylesheet.uri,
        },
      },
    ])

    expect(result.diagnostics).toEqual([])
    expect(resolver).toHaveBeenCalledExactlyOnceWith('./shared.css', component.uri)
  })

  it('does not restrict unrelated external template relationships', () => {
    const resolver = vi.fn(resolveSpecifier)

    const result = resolveProjectResources(
      [
        createComponentAnalysis([restrictedReference], [templateReference]),
        createStylesheetAnalysis(),
        createTemplateAnalysis(),
      ],
      [],
      createProvider(),
      resolver,
    )

    expect(result.relationships.map(({ target }) => target)).toEqual([
      { kind: 'unsupported' },
      { kind: 'resolved', uri: template.uri },
    ])

    expect(result.diagnostics).toEqual([expectedDiagnostic])
    expect(resolver).toHaveBeenCalledExactlyOnceWith('./card.html', component.uri)
  })
})
