import type { ComponentDeclaration, SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/adapter-registry.js'
import { collectComponentStyleBoundaries } from '../src/component-style-boundaries.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import {
  createComponentLookup,
  findComponentResources,
  findComponentStylingResults,
  resolveComponentOwner,
} from '../src/component-ownership.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from '../src/external-style-analysis.js'
import type { ExternalTemplateAnalysis } from '../src/external-template-analysis.js'
import type { ImportedStyleAnalysis } from '../src/imported-style-analysis.js'
import { createSourceLocationResolver } from '../src/source.js'
import { projectStylingScopes } from '../src/style-scope-projection.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///project/components.ts',
  languageId: 'typescript',
  content: 'Card Badge',
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

const resolve = createSourceLocationResolver(document)
const card = resolve(0, 4)
const badge = resolve(5, 10)

function createComponent(location: SourceLocation): ComponentDeclaration {
  return {
    name: 'Component',
    location,
    evidence: {
      kind: 'source',
      reason: 'Authored component declaration',
      locations: [location],
    },
  }
}

function createEmbeddedStyle(component?: SourceLocation): EmbeddedStyleAnalysis {
  return {
    block: {
      languageId: 'css',
      location: resolve(0, 4),
      ...(component === undefined ? {} : { component }),
      scopes: [{ kind: 'global' }],
    },
    adapterId: 'test-css',
    result: createStylingResult(stylesheet),
  }
}

function createExternalStyle(component?: SourceLocation): ExternalStyleAnalysis {
  return {
    importerUri: document.uri,
    targetUri: stylesheet.uri,
    reference: {
      specifier: './shared.css',
      location: resolve(0, 4),
      specifierLocation: resolve(0, 4),
      ...(component === undefined ? {} : { component }),
      scopes: [{ kind: 'global' }],
    },
    adapterId: 'test-css',
    result: createStylingResult(stylesheet),
  }
}

function createImportedStyle(origin: ImportedStyleAnalysis['origin']): ImportedStyleAnalysis {
  return {
    origin,
    importChain: [
      {
        importerUri: document.uri,
        targetUri: stylesheet.uri,
        reference: {
          specifier: './shared.css',
          location: resolve(0, 4),
          specifierLocation: resolve(0, 4),
          placement: 'leading',
        },
      },
    ],
    targetUri: stylesheet.uri,
    adapterId: 'test-css',
    result: createStylingResult(stylesheet),
  }
}

function createExternalTemplate(component: SourceLocation): ExternalTemplateAnalysis {
  const targetUri = 'file:///project/shared.html'

  return {
    importerUri: document.uri,
    targetUri,
    adapterId: 'test-framework',
    reference: {
      specifier: './shared.html',
      location: resolve(0, 4),
      specifierLocation: resolve(0, 4),
      component,
    },
    result: {
      documentUri: targetUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
    },
  }
}

const emptyResources = {
  embeddedStyles: [],
  externalStyles: [],
  importedStyles: [],
  externalTemplates: [],
}

describe('Component identity', () => {
  it('creates an empty lookup without declarations', () => {
    expect(createComponentLookup([]).size).toBe(0)
  })

  it('resolves equivalent source locations independently of object identity', () => {
    const declaration = createComponent(card)
    const components = createComponentLookup([declaration])

    expect(resolveComponentOwner(components, resolve(0, 4))).toBe(declaration)
  })

  it('distinguishes components with identical names in the same document', () => {
    const first = createComponent(card)
    const second = createComponent(badge)
    const components = createComponentLookup([first, second])

    expect(components.size).toBe(2)
    expect(resolveComponentOwner(components, card)).toBe(first)
    expect(resolveComponentOwner(components, badge)).toBe(second)
  })

  it('distinguishes equivalent ranges in different documents', () => {
    const first = createComponent(card)
    const second = createComponent({
      ...card,
      uri: 'file:///project/other.ts',
    })
    const components = createComponentLookup([first, second])

    expect(components.size).toBe(2)
    expect(resolveComponentOwner(components, second.location)).toBe(second)
  })

  it('preserves absent ownership', () => {
    const components = createComponentLookup([createComponent(card)])

    expect(resolveComponentOwner(components, undefined)).toBeUndefined()
  })

  it('does not infer ownership from source range containment', () => {
    const components = createComponentLookup([createComponent(card)])

    expect(resolveComponentOwner(components, resolve(1, 3))).toBeUndefined()
  })
})

describe('Component resource associations', () => {
  it('returns empty associations when no resources are available', () => {
    expect(findComponentResources(emptyResources, card)).toEqual(emptyResources)
  })

  it('preserves ownership of embedded global styles', () => {
    const owned = createEmbeddedStyle(card)
    const other = createEmbeddedStyle(badge)
    const unknown = createEmbeddedStyle()

    const resources = findComponentResources(
      {
        ...emptyResources,
        embeddedStyles: [owned, other, unknown],
      },
      card,
    )

    expect(resources.embeddedStyles).toEqual([owned])
    expect(resources.embeddedStyles[0]).toBe(owned)
  })

  it('preserves independent associations with a shared external stylesheet', () => {
    const first = createExternalStyle(card)
    const second = createExternalStyle(badge)

    const source = {
      ...emptyResources,
      externalStyles: [first, second],
    }

    expect(findComponentResources(source, card).externalStyles).toEqual([first])
    expect(findComponentResources(source, badge).externalStyles).toEqual([second])
    expect(first.targetUri).toBe(second.targetUri)
  })

  it('does not assign document-level imports to individual components', () => {
    const source = {
      ...emptyResources,
      externalStyles: [createExternalStyle()],
    }

    expect(findComponentResources(source, card)).toEqual(emptyResources)
    expect(findComponentResources(source, badge)).toEqual(emptyResources)
  })

  it('preserves imported stylesheet associations from embedded origins', () => {
    const first = createImportedStyle({
      kind: 'embedded',
      importerUri: document.uri,
      block: createEmbeddedStyle(card).block,
    })
    const second = createImportedStyle({
      kind: 'embedded',
      importerUri: document.uri,
      block: createEmbeddedStyle(badge).block,
    })

    const source = {
      ...emptyResources,
      importedStyles: [first, second],
    }

    expect(findComponentResources(source, card).importedStyles).toEqual([first])
    expect(findComponentResources(source, badge).importedStyles).toEqual([second])
  })

  it('preserves imported stylesheet associations from external origins', () => {
    const first = createImportedStyle({
      kind: 'external',
      importerUri: document.uri,
      reference: createExternalStyle(card).reference,
    })
    const unknown = createImportedStyle({
      kind: 'external',
      importerUri: document.uri,
      reference: createExternalStyle().reference,
    })

    const resources = findComponentResources(
      {
        ...emptyResources,
        importedStyles: [first, unknown],
      },
      card,
    )

    expect(resources.importedStyles).toEqual([first])
    expect(resources.importedStyles[0]).toBe(first)
  })

  it('preserves independent ownership of a shared external template', () => {
    const first = createExternalTemplate(card)
    const second = createExternalTemplate(badge)

    const source = {
      ...emptyResources,
      externalTemplates: [first, second],
    }

    expect(findComponentResources(source, card).externalTemplates).toEqual([first])
    expect(findComponentResources(source, badge).externalTemplates).toEqual([second])
    expect(first.targetUri).toBe(second.targetUri)
  })
})

describe('Component styling interpretations', () => {
  it('returns no styling interpretations without associated resources', () => {
    expect(findComponentStylingResults(emptyResources, card)).toEqual([])
  })

  it('collects styling interpretations from all supported resource origins', () => {
    const embedded = createEmbeddedStyle(card)
    const external = createExternalStyle(card)
    const imported = createImportedStyle({
      kind: 'external',
      importerUri: document.uri,
      reference: external.reference,
    })

    const source = {
      ...emptyResources,
      embeddedStyles: [
        {
          ...embedded,
          result: projectStylingScopes(embedded.result, [{ kind: 'component', owner: card }]),
        },
      ],
      externalStyles: [external],
      importedStyles: [
        {
          ...imported,
          result: projectStylingScopes(imported.result, [{ kind: 'unknown' }]),
        },
      ],
      externalTemplates: [createExternalTemplate(card)],
    }

    expect(findComponentStylingResults(source, card)).toEqual([
      source.embeddedStyles[0]?.result,
      external.result,
      source.importedStyles[0]?.result,
    ])
  })

  it('deduplicates equivalent interpretations without losing resource occurrences', () => {
    const first = createExternalStyle(card)
    const second = createExternalStyle(card)

    const source = {
      ...emptyResources,
      externalStyles: [first, second],
    }

    expect(findComponentResources(source, card).externalStyles).toHaveLength(2)
    expect(findComponentStylingResults(source, card)).toEqual([first.result])
    expect(findComponentStylingResults(source, card)[0]).toBe(first.result)
  })

  it('preserves independent component associations with equivalent styling interpretations', () => {
    const first = createExternalStyle(card)
    const second = createExternalStyle(badge)

    const source = {
      ...emptyResources,
      externalStyles: [first, second],
    }

    expect(findComponentStylingResults(source, card)).toEqual([first.result])
    expect(findComponentStylingResults(source, badge)).toEqual([second.result])
  })

  it('preserves distinct contextual interpretations of the same source', () => {
    const global = createExternalStyle(card)
    const scoped = {
      ...global,
      result: projectStylingScopes(global.result, [{ kind: 'component' as const, owner: card }]),
    }

    const source = {
      ...emptyResources,
      externalStyles: [global, scoped],
    }

    expect(findComponentStylingResults(source, card)).toEqual([global.result, scoped.result])
  })

  it('excludes failed styling interpretations without losing their resource associations', () => {
    const failed = {
      ...createExternalStyle(card),
      result: createStylingResult(stylesheet, 'failed'),
    }

    const source = {
      ...emptyResources,
      externalStyles: [failed],
    }

    expect(findComponentResources(source, card).externalStyles).toEqual([failed])
    expect(findComponentStylingResults(source, card)).toEqual([])
  })
})

describe('Contextual component style boundaries', () => {
  function createAnalysis(): DocumentAnalysis {
    return {
      kind: 'framework',
      document,
      adapterId: 'test-framework',
      result: createFrameworkResult(document),
    }
  }

  function createRegistry() {
    const analyzeStyleBoundaries = vi.fn(() => ({
      boundaries: [],
      scopeAttributes: [],
    }))

    const registry = createAdapterRegistry([
      {
        id: 'test-framework',
        kind: 'framework',
        supportedLanguageIds: ['typescript'],
        analyze: createFrameworkResult,
        analyzeStyleBoundaries,
      },
    ])

    return { registry, analyzeStyleBoundaries }
  }

  it('collects no interpretations without styling resources', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    expect(collectComponentStyleBoundaries([createAnalysis()], [], [], [], registry)).toEqual([])
    expect(analyzeStyleBoundaries).not.toHaveBeenCalled()
  })

  it('interprets embedded styles using the originating framework', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()
    const style = createEmbeddedStyle(card)

    const results = collectComponentStyleBoundaries([createAnalysis()], [style], [], [], registry)

    expect(results).toEqual([
      {
        component: card,
        scopes: style.block.scopes,
        result: style.result,
        findings: { boundaries: [], scopeAttributes: [] },
      },
    ])
    expect(analyzeStyleBoundaries).toHaveBeenCalledExactlyOnceWith(
      style.result.rules,
      style.block.scopes,
    )
  })

  it('interprets external styles using the originating framework', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()
    const style = createExternalStyle(card)

    const results = collectComponentStyleBoundaries([createAnalysis()], [], [style], [], registry)

    expect(results).toHaveLength(1)
    expect(results[0]?.component).toEqual(card)
    expect(analyzeStyleBoundaries).toHaveBeenCalledExactlyOnceWith(
      style.result.rules,
      style.reference.scopes,
    )
  })

  it('interprets imports originating from embedded and external styles', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()
    const embedded = createEmbeddedStyle(card)
    const external = createExternalStyle(badge)

    const imports = [
      createImportedStyle({
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      }),
      createImportedStyle({
        kind: 'external',
        importerUri: document.uri,
        reference: external.reference,
      }),
    ]

    const results = collectComponentStyleBoundaries([createAnalysis()], [], [], imports, registry)

    expect(results.map(({ component }) => component)).toEqual([card, badge])
    expect(analyzeStyleBoundaries).toHaveBeenCalledTimes(2)
  })

  it('preserves independent component interpretations of shared styles', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    const results = collectComponentStyleBoundaries(
      [createAnalysis()],
      [],
      [createExternalStyle(card), createExternalStyle(badge)],
      [],
      registry,
    )

    expect(results.map(({ component }) => component)).toEqual([card, badge])
    expect(analyzeStyleBoundaries).toHaveBeenCalledTimes(2)
  })

  it('deduplicates equivalent interpretations for the same component', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    const results = collectComponentStyleBoundaries(
      [createAnalysis()],
      [createEmbeddedStyle(card)],
      [createExternalStyle(resolve(0, 4))],
      [],
      registry,
    )

    expect(results).toHaveLength(1)
    expect(analyzeStyleBoundaries).toHaveBeenCalledTimes(1)
  })

  it('preserves distinct surrounding scopes for equivalent styling findings', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()
    const style = createExternalStyle(card)

    const results = collectComponentStyleBoundaries(
      [createAnalysis()],
      [],
      [
        style,
        {
          ...style,
          reference: {
            ...style.reference,
            scopes: [{ kind: 'component', owner: card }],
          },
        },
      ],
      [],
      registry,
    )

    expect(results).toHaveLength(2)
    expect(analyzeStyleBoundaries).toHaveBeenCalledTimes(2)
  })

  it('excludes styles without known component ownership', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    expect(
      collectComponentStyleBoundaries(
        [createAnalysis()],
        [createEmbeddedStyle()],
        [],
        [],
        registry,
      ),
    ).toEqual([])
    expect(analyzeStyleBoundaries).not.toHaveBeenCalled()
  })

  it('excludes failed stylesheet analyses', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()
    const style = {
      ...createEmbeddedStyle(card),
      result: createStylingResult(stylesheet, 'failed'),
    }

    expect(collectComponentStyleBoundaries([createAnalysis()], [style], [], [], registry)).toEqual(
      [],
    )
    expect(analyzeStyleBoundaries).not.toHaveBeenCalled()
  })

  it('excludes resources without an originating framework analysis', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    expect(
      collectComponentStyleBoundaries([], [createEmbeddedStyle(card)], [], [], registry),
    ).toEqual([])
    expect(analyzeStyleBoundaries).not.toHaveBeenCalled()
  })

  it('excludes resources originating from failed framework analyses', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    const analysis: DocumentAnalysis = {
      kind: 'framework',
      document,
      adapterId: 'test-framework',
      result: createFrameworkResult(document, 'failed'),
    }

    expect(
      collectComponentStyleBoundaries([analysis], [createEmbeddedStyle(card)], [], [], registry),
    ).toEqual([])
    expect(analyzeStyleBoundaries).not.toHaveBeenCalled()
  })

  it('ignores standalone styling analyses when resolving framework ownership', () => {
    const { registry, analyzeStyleBoundaries } = createRegistry()

    const analysis: DocumentAnalysis = {
      kind: 'styling',
      document,
      adapterId: 'test-css',
      result: createStylingResult(document),
    }

    expect(
      collectComponentStyleBoundaries([analysis], [createEmbeddedStyle(card)], [], [], registry),
    ).toEqual([])
    expect(analyzeStyleBoundaries).not.toHaveBeenCalled()
  })

  it('handles unavailable originating adapters', () => {
    expect(
      collectComponentStyleBoundaries(
        [createAnalysis()],
        [createEmbeddedStyle(card)],
        [],
        [],
        createAdapterRegistry(),
      ),
    ).toEqual([])
  })

  it('handles originating adapters without boundary interpretation', () => {
    const registry = createAdapterRegistry([
      {
        id: 'test-framework',
        kind: 'framework',
        supportedLanguageIds: ['typescript'],
        analyze: createFrameworkResult,
      },
    ])

    expect(
      collectComponentStyleBoundaries(
        [createAnalysis()],
        [createEmbeddedStyle(card)],
        [],
        [],
        registry,
      ),
    ).toEqual([])
  })

  it('does not interpret boundaries using styling adapters', () => {
    const registry = createAdapterRegistry([
      {
        id: 'test-framework',
        kind: 'styling',
        supportedLanguageIds: ['css'],
        analyze: createStylingResult,
      },
    ])

    expect(
      collectComponentStyleBoundaries(
        [createAnalysis()],
        [createEmbeddedStyle(card)],
        [],
        [],
        registry,
      ),
    ).toEqual([])
  })
})

describe('Effective component resource interpretations', () => {
  it('prefers effective embedded styles over original analyses', () => {
    const original = createEmbeddedStyle(card)
    const effective = createEmbeddedStyle(badge)

    const source = {
      ...emptyResources,
      embeddedStyles: [original, effective],
      effectiveEmbeddedStyles: [effective],
    }

    expect(findComponentResources(source, card).embeddedStyles).toEqual([])
    expect(findComponentResources(source, badge).embeddedStyles).toEqual([effective])
    expect(findComponentStylingResults(source, card)).toEqual([])
    expect(findComponentStylingResults(source, badge)).toEqual([effective.result])
  })

  it('respects an explicitly empty effective stylesheet collection', () => {
    const source = {
      ...emptyResources,
      embeddedStyles: [createEmbeddedStyle(card)],
      effectiveEmbeddedStyles: [],
    }

    expect(findComponentResources(source, card).embeddedStyles).toEqual([])
    expect(findComponentStylingResults(source, card)).toEqual([])
  })
})
