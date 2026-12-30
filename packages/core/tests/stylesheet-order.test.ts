import type { SourceDocument, StylesheetImport } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from '../src/external-style-analysis.js'
import type { ImportedStyleAnalysis } from '../src/imported-style-analysis.js'
import type { ProjectResourceRelationship } from '../src/project-resources.js'
import { createSourceLocationResolver } from '../src/source.js'
import { getProjectStylesheetOrder, type ProjectStylesheetOrderSource } from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///project/index.html',
  languageId: 'html',
  content: ' '.repeat(200),
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'shared',
}

const resolve = createSourceLocationResolver(document)

function createEmbeddedStyle(offset: number): EmbeddedStyleAnalysis {
  return {
    block: {
      languageId: 'css',
      location: resolve(offset, offset + 10),
      scopes: [{ kind: 'global' }],
    },
    adapterId: 'test-css',
    result: {
      ...createStylingResult(document),
      imports: [],
    },
  }
}

function createExternalStyle(offset: number): ExternalStyleAnalysis {
  const location = resolve(offset, offset + 10)

  return {
    importerUri: document.uri,
    targetUri: stylesheet.uri,
    reference: {
      specifier: './shared.css',
      location,
      specifierLocation: location,
      scopes: [{ kind: 'global' }],
    },
    adapterId: 'test-css',
    result: {
      ...createStylingResult(stylesheet),
      imports: [],
    },
  }
}

function createRelationship(analysis: ExternalStyleAnalysis): ProjectResourceRelationship {
  return {
    importerUri: analysis.importerUri,
    resource: {
      kind: 'external-style',
      reference: analysis.reference,
    },
    target: {
      kind: 'resolved',
      uri: analysis.targetUri,
    },
  }
}

function createProject(
  embeddedStyles: readonly EmbeddedStyleAnalysis[] = [],
  externalStyles: readonly ExternalStyleAnalysis[] = [],
): ProjectStylesheetOrderSource {
  const framework: DocumentAnalysis = {
    kind: 'framework',
    document,
    adapterId: 'test-html',
    result: {
      ...createFrameworkResult(document),
      styleBlocks: embeddedStyles.map(({ block }) => block),
      externalStyleReferences: externalStyles.map(({ reference }) => reference),
    },
  }

  return {
    effectiveDocuments: [framework],
    effectiveEmbeddedStyles: embeddedStyles,
    externalStyles,
    importedStyles: [],
    resourceRelationships: externalStyles.map(createRelationship),
  }
}

describe('Authored stylesheet ordering', () => {
  it('returns complete empty ordering for a document without stylesheets', () => {
    const order = getProjectStylesheetOrder(createProject(), document.uri)

    expect(order).toEqual({
      documentUri: document.uri,
      status: 'complete',
      roots: [],
      orderedStyles: [],
    })
  })

  it('interleaves embedded and external stylesheets in authored source order', () => {
    const first = createExternalStyle(10)
    const embedded = createEmbeddedStyle(30)
    const last = createExternalStyle(50)

    const project = createProject([embedded], [first, last])
    const order = getProjectStylesheetOrder(project, document.uri)

    expect(order.status).toBe('complete')
    expect(order.roots.map(({ kind }) => kind)).toEqual(['external', 'embedded', 'external'])
    expect(order.orderedStyles).toEqual([
      { kind: 'external', analysis: first },
      { kind: 'embedded', analysis: embedded },
      { kind: 'external', analysis: last },
    ])
  })

  it('does not depend on the ordering of analysis collections', () => {
    const first = createExternalStyle(10)
    const second = createEmbeddedStyle(30)
    const third = createExternalStyle(50)
    const fourth = createEmbeddedStyle(70)

    const project = createProject([fourth, second], [third, first])
    const order = getProjectStylesheetOrder(project, document.uri)

    expect(order.status).toBe('complete')
    expect(order.orderedStyles.map(({ analysis }) => analysis)).toEqual([
      first,
      second,
      third,
      fourth,
    ])
  })

  it('preserves repeated occurrences of the same external stylesheet', () => {
    const first = createExternalStyle(10)
    const second = createExternalStyle(30)

    const order = getProjectStylesheetOrder(createProject([], [first, second]), document.uri)

    expect(first.targetUri).toBe(second.targetUri)
    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(2)
    expect(order.orderedStyles).toHaveLength(2)
    expect(order.orderedStyles[0]?.analysis).toBe(first)
    expect(order.orderedStyles[1]?.analysis).toBe(second)
  })

  it('preserves original analysis and resource relationship identities', () => {
    const embedded = createEmbeddedStyle(10)
    const external = createExternalStyle(30)
    const project = createProject([embedded], [external])

    const order = getProjectStylesheetOrder(project, document.uri)

    expect(order.roots[0]?.analysis).toBe(embedded)
    expect(order.roots[1]?.analysis).toBe(external)
    expect(order.orderedStyles[0]?.analysis).toBe(embedded)
    expect(order.orderedStyles[1]?.analysis).toBe(external)

    const root = order.roots[1]

    expect(root?.kind).toBe('external')

    if (root?.kind !== 'external') {
      throw new Error('Expected an external stylesheet occurrence')
    }

    expect(root.relationship).toBe(project.resourceRelationships[0])
  })
})

const tokens: SourceDocument = {
  uri: 'file:///project/tokens.css',
  languageId: 'css',
  content: 'tokens',
}

const theme: SourceDocument = {
  uri: 'file:///project/theme.css',
  languageId: 'css',
  content: 'theme',
}

function createImport(
  importer: SourceDocument,
  target: SourceDocument,
  offset: number,
): StylesheetImport {
  const location = createSourceLocationResolver(importer)(offset, offset + 1)

  return {
    specifier: target.uri.replace('file:///project/', './'),
    location,
    specifierLocation: location,
    placement: 'leading',
  }
}

function createImportedStyle(
  origin: ImportedStyleAnalysis['origin'],
  importChain: ImportedStyleAnalysis['importChain'],
  target: SourceDocument,
  imports: readonly StylesheetImport[] = [],
): ImportedStyleAnalysis {
  return {
    origin,
    importChain,
    targetUri: target.uri,
    adapterId: 'test-css',
    result: {
      ...createStylingResult(target),
      imports,
    },
  }
}

describe('Supported stylesheet import ordering', () => {
  it('places nested imports before their importing stylesheet', () => {
    const reference = createImport(document, stylesheet, 12)
    const nested = createImport(stylesheet, tokens, 0)
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, imports: [reference] },
    }

    const origin = {
      kind: 'embedded',
      importerUri: document.uri,
      block: embedded.block,
    } as const

    const parent = createImportedStyle(
      origin,
      [{ importerUri: document.uri, reference, targetUri: stylesheet.uri }],
      stylesheet,
      [nested],
    )

    const child = createImportedStyle(
      origin,
      [
        ...parent.importChain,
        {
          importerUri: stylesheet.uri,
          reference: nested,
          targetUri: tokens.uri,
        },
      ],
      tokens,
    )

    const project = {
      ...createProject([embedded]),
      importedStyles: [parent, child],
    }

    const order = getProjectStylesheetOrder(project, document.uri)

    expect(order.status).toBe('complete')
    expect(order.orderedStyles).toEqual([
      { kind: 'imported', analysis: child },
      { kind: 'imported', analysis: parent },
      { kind: 'embedded', analysis: embedded },
    ])
    expect(project.importedStyles).toEqual([parent, child])
  })

  it('preserves authored sibling import order independently of analysis order', () => {
    const first = createImport(document, stylesheet, 12)
    const second = createImport(document, theme, 15)
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, imports: [first, second] },
    }

    const origin = {
      kind: 'embedded',
      importerUri: document.uri,
      block: embedded.block,
    } as const

    const shared = createImportedStyle(
      origin,
      [
        {
          importerUri: document.uri,
          reference: first,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const themed = createImportedStyle(
      origin,
      [
        {
          importerUri: document.uri,
          reference: second,
          targetUri: theme.uri,
        },
      ],
      theme,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [themed, shared],
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles.map(({ analysis }) => analysis)).toEqual([shared, themed, embedded])
  })

  it('preserves repeated imports of the same stylesheet', () => {
    const first = createImport(document, stylesheet, 12)
    const second = createImport(document, stylesheet, 15)
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, imports: [first, second] },
    }

    const origin = {
      kind: 'embedded',
      importerUri: document.uri,
      block: embedded.block,
    } as const

    const occurrences = [first, second].map((reference) =>
      createImportedStyle(
        origin,
        [
          {
            importerUri: document.uri,
            reference,
            targetUri: stylesheet.uri,
          },
        ],
        stylesheet,
      ),
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: occurrences,
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles.map(({ analysis }) => analysis)).toEqual([...occurrences, embedded])
    expect(order.orderedStyles[0]?.analysis).toBe(occurrences[0])
    expect(order.orderedStyles[1]?.analysis).toBe(occurrences[1])
  })

  it('expands repeated external stylesheet occurrences independently', () => {
    const reference = createImport(stylesheet, tokens, 0)
    const externalStyles = [10, 30].map((offset) => {
      const external = createExternalStyle(offset)

      return {
        ...external,
        result: { ...external.result, imports: [reference] },
      }
    })

    const importedStyles = externalStyles.map((external) =>
      createImportedStyle(
        {
          kind: 'external',
          importerUri: document.uri,
          reference: external.reference,
        },
        [
          {
            importerUri: stylesheet.uri,
            reference,
            targetUri: tokens.uri,
          },
        ],
        tokens,
      ),
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([], externalStyles),
        importedStyles,
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles.map(({ analysis }) => analysis)).toEqual([
      importedStyles[0],
      externalStyles[0],
      importedStyles[1],
      externalStyles[1],
    ])
  })

  it('retains original imported analysis and chain identities', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, imports: [reference] },
    }

    const imported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [imported],
      },
      document.uri,
    )

    const occurrence = order.orderedStyles[0]

    expect(occurrence?.kind).toBe('imported')

    if (occurrence?.kind !== 'imported') {
      throw new Error('Expected an imported stylesheet occurrence')
    }

    expect(occurrence.analysis).toBe(imported)
    expect(occurrence.analysis.origin).toBe(imported.origin)
    expect(occurrence.analysis.importChain).toBe(imported.importChain)
    expect(occurrence.analysis.result).toBe(imported.result)
  })
})

describe('Stylesheet ordering completeness', () => {
  it('returns unavailable ordering for an unknown document', () => {
    const uri = 'file:///project/unknown.html'

    expect(getProjectStylesheetOrder(createProject(), uri)).toEqual({
      documentUri: uri,
      status: 'unavailable',
      roots: [],
      orderedStyles: [],
    })
  })

  it('returns unavailable ordering for a failed framework analysis', () => {
    const project = createProject()

    const framework: DocumentAnalysis = {
      kind: 'framework',
      document,
      adapterId: 'test-html',
      result: createFrameworkResult(document, 'failed'),
    }

    const order = getProjectStylesheetOrder(
      { ...project, effectiveDocuments: [framework] },
      document.uri,
    )

    expect(order.status).toBe('unavailable')
    expect(order.roots).toEqual([])
    expect(order.orderedStyles).toEqual([])
  })

  it('does not interpret standalone stylesheets as framework documents', () => {
    const analysis: DocumentAnalysis = {
      kind: 'styling',
      document: stylesheet,
      adapterId: 'test-css',
      result: {
        ...createStylingResult(stylesheet),
        imports: [],
      },
    }

    const order = getProjectStylesheetOrder(
      {
        ...createProject(),
        effectiveDocuments: [analysis],
      },
      stylesheet.uri,
    )

    expect(order.status).toBe('unavailable')
    expect(order.roots).toEqual([])
    expect(order.orderedStyles).toEqual([])
  })

  it('distinguishes unavailable external discovery from empty discovery', () => {
    const framework: DocumentAnalysis = {
      kind: 'framework',
      document,
      adapterId: 'test-html',
      result: createFrameworkResult(document),
    }

    const order = getProjectStylesheetOrder(
      {
        ...createProject(),
        effectiveDocuments: [framework],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.roots).toEqual([])
    expect(order.orderedStyles).toEqual([])
  })

  it.each([
    { kind: 'missing' },
    { kind: 'excluded' },
    { kind: 'unsupported' },
  ] satisfies ProjectResourceRelationship['target'][])(
    'preserves unresolved external stylesheet evidence: $kind',
    (target) => {
      const external = createExternalStyle(10)
      const embedded = createEmbeddedStyle(30)
      const relationship: ProjectResourceRelationship = {
        ...createRelationship(external),
        target,
      }

      const order = getProjectStylesheetOrder(
        {
          ...createProject([embedded], [external]),
          externalStyles: [],
          resourceRelationships: [relationship],
        },
        document.uri,
      )

      expect(order.status).toBe('incomplete')
      expect(order.roots).toEqual([
        { kind: 'external', relationship },
        { kind: 'embedded', analysis: embedded },
      ])
      expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
    },
  )

  it('does not treat a resolved relationship as successful analysis', () => {
    const external = createExternalStyle(10)

    const order = getProjectStylesheetOrder(
      {
        ...createProject([], [external]),
        externalStyles: [],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.roots).toHaveLength(1)
    expect(order.orderedStyles).toEqual([])
  })

  it('retains failed embedded stylesheet evidence without expanding it', () => {
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        status: 'failed',
        rules: [],
        classDefinitions: [],
      },
    }

    const order = getProjectStylesheetOrder(createProject([embedded]), document.uri)

    expect(order.status).toBe('incomplete')
    expect(order.roots).toEqual([{ kind: 'embedded', analysis: embedded }])
    expect(order.orderedStyles).toEqual([])
  })

  it('retains recovered stylesheet analysis with incomplete ordering', () => {
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, status: 'partial' },
    }

    const order = getProjectStylesheetOrder(createProject([embedded]), document.uri)

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it('distinguishes unavailable import discovery from empty imports', () => {
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: createStylingResult(document),
    }

    expect(embedded.result.imports).toBeUndefined()

    const order = getProjectStylesheetOrder(createProject([embedded]), document.uri)

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it.each([
    { placement: 'leading', modifiers: 'screen' },
    { placement: 'leading', modifiers: 'layer(theme)' },
    { placement: 'late' },
  ] satisfies Partial<StylesheetImport>[])(
    'retains unsupported import expansion evidence: %j',
    (overrides) => {
      const reference: StylesheetImport = {
        ...createImport(document, stylesheet, 12),
        ...overrides,
      }

      const base = createEmbeddedStyle(10)
      const embedded: EmbeddedStyleAnalysis = {
        ...base,
        result: { ...base.result, imports: [reference] },
      }

      const order = getProjectStylesheetOrder(createProject([embedded]), document.uri)

      expect(order.status).toBe('incomplete')
      expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
      expect(embedded.result.imports).toEqual([reference])
    },
  )

  it('reports incomplete expansion when an authored import has no analysis', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, imports: [reference] },
    }

    const order = getProjectStylesheetOrder(createProject([embedded]), document.uri)

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it('propagates incomplete nested import expansion to the document', () => {
    const reference = createImport(document, stylesheet, 12)
    const nested = createImport(stylesheet, tokens, 0)
    const base = createEmbeddedStyle(10)
    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: { ...base.result, imports: [reference] },
    }

    const imported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
      [nested],
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [imported],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([
      { kind: 'imported', analysis: imported },
      { kind: 'embedded', analysis: embedded },
    ])
  })
})

describe('Contextual stylesheet ordering isolation', () => {
  it('excludes embedded stylesheets belonging to another framework document', () => {
    const embedded = createEmbeddedStyle(10)

    const otherDocument: SourceDocument = {
      ...document,
      uri: 'file:///project/other.html',
    }

    const otherResolve = createSourceLocationResolver(otherDocument)

    const otherEmbedded: EmbeddedStyleAnalysis = {
      ...embedded,
      block: {
        ...embedded.block,
        location: otherResolve(10, 20),
      },
      result: {
        ...createStylingResult(otherDocument),
        imports: [],
      },
    }

    const otherFramework: DocumentAnalysis = {
      kind: 'framework',
      document: otherDocument,
      adapterId: 'test-html',
      result: {
        ...createFrameworkResult(otherDocument),
        styleBlocks: [otherEmbedded.block],
        externalStyleReferences: [],
      },
    }

    const project = createProject([embedded])

    const combinedProject: ProjectStylesheetOrderSource = {
      ...project,
      effectiveDocuments: [...project.effectiveDocuments, otherFramework],
      effectiveEmbeddedStyles: [otherEmbedded, embedded],
    }

    const firstOrder = getProjectStylesheetOrder(combinedProject, document.uri)

    const secondOrder = getProjectStylesheetOrder(combinedProject, otherDocument.uri)

    expect(firstOrder.status).toBe('complete')
    expect(firstOrder.roots).toEqual([{ kind: 'embedded', analysis: embedded }])
    expect(firstOrder.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])

    expect(secondOrder.status).toBe('complete')
    expect(secondOrder.roots).toEqual([{ kind: 'embedded', analysis: otherEmbedded }])
    expect(secondOrder.orderedStyles).toEqual([{ kind: 'embedded', analysis: otherEmbedded }])
  })

  it('excludes unrelated standalone stylesheet analyses', () => {
    const embedded = createEmbeddedStyle(10)
    const project = createProject([embedded])

    const unrelated: DocumentAnalysis = {
      kind: 'styling',
      document: stylesheet,
      adapterId: 'test-css',
      result: {
        ...createStylingResult(stylesheet),
        imports: [],
      },
    }

    const order = getProjectStylesheetOrder(
      {
        ...project,
        effectiveDocuments: [unrelated, ...project.effectiveDocuments],
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(1)
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it('isolates shared stylesheet interpretations across framework documents', () => {
    const otherDocument: SourceDocument = {
      ...document,
      uri: 'file:///project/other.vue',
      languageId: 'vue',
    }

    const otherResolve = createSourceLocationResolver(otherDocument)
    const first = createExternalStyle(10)
    const location = otherResolve(10, 20)

    const second: ExternalStyleAnalysis = {
      ...first,
      importerUri: otherDocument.uri,
      reference: {
        ...first.reference,
        location,
        specifierLocation: location,
        scopes: [{ kind: 'component', owner: otherResolve(0, 100) }],
      },
    }

    const otherAnalysis: DocumentAnalysis = {
      kind: 'framework',
      document: otherDocument,
      adapterId: 'test-vue',
      result: {
        ...createFrameworkResult(otherDocument),
        styleBlocks: [],
        externalStyleReferences: [second.reference],
      },
    }

    const project = createProject([], [first])

    const combined: ProjectStylesheetOrderSource = {
      ...project,
      effectiveDocuments: [otherAnalysis, ...project.effectiveDocuments],
      externalStyles: [second, first],
      resourceRelationships: [createRelationship(second), ...project.resourceRelationships],
    }

    const firstOrder = getProjectStylesheetOrder(combined, document.uri)

    const secondOrder = getProjectStylesheetOrder(combined, otherDocument.uri)

    expect(firstOrder.status).toBe('complete')
    expect(secondOrder.status).toBe('complete')
    expect(firstOrder.orderedStyles).toHaveLength(1)
    expect(secondOrder.orderedStyles).toHaveLength(1)
    expect(firstOrder.orderedStyles[0]?.analysis).toBe(first)
    expect(secondOrder.orderedStyles[0]?.analysis).toBe(second)
    expect(first.targetUri).toBe(second.targetUri)
  })

  it('preserves distinct owners at the same authored source location', () => {
    const base = createExternalStyle(10)

    const first: ExternalStyleAnalysis = {
      ...base,
      reference: {
        ...base.reference,
        scopes: [{ kind: 'component', owner: resolve(30, 60) }],
      },
    }

    const second: ExternalStyleAnalysis = {
      ...base,
      reference: {
        ...base.reference,
        scopes: [{ kind: 'component', owner: resolve(70, 100) }],
      },
    }

    const order = getProjectStylesheetOrder(createProject([], [first, second]), document.uri)

    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(2)
    expect(order.orderedStyles).toHaveLength(2)
    expect(order.orderedStyles[0]?.analysis).toBe(first)
    expect(order.orderedStyles[1]?.analysis).toBe(second)
  })

  it('does not restore excluded framework document interpretations', () => {
    const embedded = createEmbeddedStyle(10)
    const external = createExternalStyle(30)

    const project = {
      ...createProject([embedded], [external]),
      effectiveDocuments: [],
      effectiveEmbeddedStyles: [],
    }

    expect(getProjectStylesheetOrder(project, document.uri)).toEqual({
      documentUri: document.uri,
      status: 'unavailable',
      roots: [],
      orderedStyles: [],
    })
  })

  it('preserves applicability limitations without claiming runtime applicability', () => {
    const base = createExternalStyle(10)

    const external: ExternalStyleAnalysis = {
      ...base,
      reference: {
        ...base.reference,
        applicability: {
          conditions: [
            {
              kind: 'media',
              text: 'print',
              mediaType: 'print',
              location: resolve(12, 17),
            },
          ],
          limitations: [
            {
              kind: 'disabled',
              reason: 'Authored disabled stylesheet.',
              location: resolve(17, 20),
            },
          ],
        },
      },
    }

    const order = getProjectStylesheetOrder(createProject([], [external]), document.uri)

    expect(order.status).toBe('complete')
    expect(order.orderedStyles).toEqual([{ kind: 'external', analysis: external }])
    expect(order.orderedStyles[0]?.analysis).toBe(external)
  })

  it('retains embedded analysis when authored resolution limitations prevent expansion', () => {
    const base = createEmbeddedStyle(10)
    const reference = createImport(document, stylesheet, 12)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      block: {
        ...base.block,
        resolutionLimitation: {
          reason: 'Authored resource resolution is unsupported.',
          location: resolve(0, 5),
        },
      },
      result: {
        ...base.result,
        imports: [reference],
      },
    }

    const order = getProjectStylesheetOrder(createProject([embedded]), document.uri)

    expect(order.status).toBe('incomplete')
    expect(order.roots).toEqual([{ kind: 'embedded', analysis: embedded }])
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it('does not mutate existing project evidence when ordering stylesheets', () => {
    const first = createEmbeddedStyle(10)
    const second = createEmbeddedStyle(30)
    const external = createExternalStyle(20)

    const project = createProject(Object.freeze([second, first]), Object.freeze([external]))

    const frozenProject = Object.freeze({
      ...project,
      effectiveDocuments: Object.freeze(project.effectiveDocuments),
      resourceRelationships: Object.freeze(project.resourceRelationships),
      importedStyles: Object.freeze(project.importedStyles),
    })

    const before = JSON.stringify(frozenProject)

    const order = getProjectStylesheetOrder(frozenProject, document.uri)

    expect(order.status).toBe('complete')
    expect(order.orderedStyles.map(({ analysis }) => analysis)).toEqual([first, external, second])
    expect(JSON.stringify(frozenProject)).toBe(before)
    expect(frozenProject.effectiveEmbeddedStyles).toEqual([second, first])
  })
})

describe('Authored stylesheet evidence completeness', () => {
  it('reports incomplete ordering when an authored embedded block has no analysis', () => {
    const embedded = createEmbeddedStyle(10)
    const project = createProject([embedded])

    const order = getProjectStylesheetOrder(
      {
        ...project,
        effectiveEmbeddedStyles: [],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([])
  })

  it('reports incomplete ordering when an authored external reference has no relationship', () => {
    const external = createExternalStyle(10)
    const project = createProject([], [external])

    const order = getProjectStylesheetOrder(
      {
        ...project,
        externalStyles: [],
        resourceRelationships: [],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([])
  })

  it('retains available stylesheet ordering when another authored block is missing', () => {
    const first = createEmbeddedStyle(10)
    const second = createEmbeddedStyle(30)
    const external = createExternalStyle(20)

    const project = createProject([first, second], [external])

    const order = getProjectStylesheetOrder(
      {
        ...project,
        effectiveEmbeddedStyles: [second],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([
      { kind: 'external', analysis: external },
      { kind: 'embedded', analysis: second },
    ])
  })

  it('does not confuse missing contextual ownership with matching source locations', () => {
    const base = createExternalStyle(10)

    const first: ExternalStyleAnalysis = {
      ...base,
      reference: {
        ...base.reference,
        scopes: [{ kind: 'component', owner: resolve(30, 60) }],
      },
    }

    const second: ExternalStyleAnalysis = {
      ...base,
      reference: {
        ...base.reference,
        scopes: [{ kind: 'component', owner: resolve(70, 100) }],
      },
    }

    const project = createProject([], [first, second])

    const order = getProjectStylesheetOrder(
      {
        ...project,
        externalStyles: [first],
        resourceRelationships: [createRelationship(first)],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([{ kind: 'external', analysis: first }])
  })
})

describe('Stylesheet occurrence identity integrity', () => {
  it('detects different authored identities despite equal occurrence counts', () => {
    const first = createEmbeddedStyle(10)
    const second = createEmbeddedStyle(30)

    const project = createProject([first, second])

    const order = getProjectStylesheetOrder(
      {
        ...project,
        effectiveEmbeddedStyles: [first, first],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
  })

  it('detects surplus embedded stylesheet evidence', () => {
    const first = createEmbeddedStyle(10)
    const second = createEmbeddedStyle(30)

    const order = getProjectStylesheetOrder(
      {
        ...createProject([first]),
        effectiveEmbeddedStyles: [first, second],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
  })

  it('does not arbitrarily select between ambiguous external analyses', () => {
    const first = createExternalStyle(10)

    const second: ExternalStyleAnalysis = {
      ...first,
      adapterId: 'other-css',
    }

    const order = getProjectStylesheetOrder(
      {
        ...createProject([], [first]),
        externalStyles: [first, second],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.roots).toEqual([
      {
        kind: 'external',
        relationship: createRelationship(first),
      },
    ])
    expect(order.orderedStyles).toEqual([])
  })

  it('rejects import occurrences with an inconsistent importer URI', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference],
      },
    }

    const imported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      },
      [
        {
          importerUri: tokens.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [imported],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it('rejects import occurrences with an inconsistent target URI', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference],
      },
    }

    const imported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: tokens.uri,
        },
      ],
      stylesheet,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [imported],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })
})

describe('Repeated stylesheet occurrence integrity', () => {
  it('preserves repeated identical authored imports as distinct occurrences', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference, reference],
      },
    }

    const origin: ImportedStyleAnalysis['origin'] = {
      kind: 'embedded',
      importerUri: document.uri,
      block: embedded.block,
    }

    const first = createImportedStyle(
      origin,
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const second = createImportedStyle(
      origin,
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [first, second],
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles).toHaveLength(3)
    expect(order.orderedStyles[0]?.analysis).toBe(first)
    expect(order.orderedStyles[1]?.analysis).toBe(second)
    expect(order.orderedStyles[2]?.analysis).toBe(embedded)
  })

  it('does not reuse one imported analysis for multiple authored occurrences', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference, reference],
      },
    }

    const imported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [imported],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(
      order.orderedStyles.filter(({ kind }) => kind === 'imported').length,
    ).toBeLessThanOrEqual(1)
  })

  it('does not reuse one external analysis for multiple authored relationships', () => {
    const external = createExternalStyle(10)
    const project = createProject([], [external, external])

    const order = getProjectStylesheetOrder(
      {
        ...project,
        externalStyles: [external],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.roots).toHaveLength(2)
    expect(
      order.orderedStyles.filter(({ kind }) => kind === 'external').length,
    ).toBeLessThanOrEqual(1)
  })

  it('preserves independent nested expansions of identical parent imports', () => {
    const reference = createImport(document, stylesheet, 12)
    const nestedReference = createImport(stylesheet, tokens, 0)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference, reference],
      },
    }

    const origin: ImportedStyleAnalysis['origin'] = {
      kind: 'embedded',
      importerUri: document.uri,
      block: embedded.block,
    }

    const first = createImportedStyle(
      origin,
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
      [nestedReference],
    )

    const second = createImportedStyle(
      origin,
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
      [nestedReference],
    )

    const firstNested = createImportedStyle(
      origin,
      [
        ...first.importChain,
        {
          importerUri: stylesheet.uri,
          reference: nestedReference,
          targetUri: tokens.uri,
        },
      ],
      tokens,
    )

    const secondNested = createImportedStyle(
      origin,
      [
        ...second.importChain,
        {
          importerUri: stylesheet.uri,
          reference: nestedReference,
          targetUri: tokens.uri,
        },
      ],
      tokens,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [first, firstNested, second, secondNested],
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles).toHaveLength(5)

    const expected = [firstNested, first, secondNested, second, embedded]

    expected.forEach((analysis, index) => {
      expect(order.orderedStyles[index]?.analysis).toBe(analysis)
    })
  })
})

describe('Stylesheet root occurrence isolation', () => {
  it('isolates imports from structurally equivalent embedded roots', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const first: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference],
      },
    }

    const second: EmbeddedStyleAnalysis = {
      ...first,
      block: { ...first.block },
    }

    const firstImported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: first.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const secondImported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: second.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([first, second]),
        importedStyles: [secondImported, firstImported],
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles).toHaveLength(4)

    const expected = [firstImported, first, secondImported, second]

    expected.forEach((analysis, index) => {
      expect(order.orderedStyles[index]?.analysis).toBe(analysis)
    })
  })

  it('isolates imports from structurally equivalent external roots', () => {
    const reference = createImport(stylesheet, tokens, 0)
    const base = createExternalStyle(10)

    const first: ExternalStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference],
      },
    }

    const second: ExternalStyleAnalysis = {
      ...first,
      reference: { ...first.reference },
    }

    const firstImported = createImportedStyle(
      {
        kind: 'external',
        importerUri: document.uri,
        reference: first.reference,
      },
      [
        {
          importerUri: stylesheet.uri,
          reference,
          targetUri: tokens.uri,
        },
      ],
      tokens,
    )

    const secondImported = createImportedStyle(
      {
        kind: 'external',
        importerUri: document.uri,
        reference: second.reference,
      },
      [
        {
          importerUri: stylesheet.uri,
          reference,
          targetUri: tokens.uri,
        },
      ],
      tokens,
    )

    const order = getProjectStylesheetOrder(
      {
        ...createProject([], [first, second]),
        importedStyles: [secondImported, firstImported],
      },
      document.uri,
    )

    expect(order.status).toBe('complete')
    expect(order.orderedStyles).toHaveLength(4)

    const expected = [firstImported, first, secondImported, second]

    expected.forEach((analysis, index) => {
      expect(order.orderedStyles[index]?.analysis).toBe(analysis)
    })
  })

  it('excludes imported analyses belonging to another framework document', () => {
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      result: {
        ...base.result,
        imports: [reference],
      },
    }

    const imported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: document.uri,
        block: embedded.block,
      },
      [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const otherDocument: SourceDocument = {
      ...document,
      uri: 'file:///project/other.vue',
      languageId: 'vue',
    }

    const otherResolve = createSourceLocationResolver(otherDocument)
    const otherReference = createImport(otherDocument, stylesheet, 12)

    const otherEmbedded: EmbeddedStyleAnalysis = {
      ...embedded,
      block: {
        ...embedded.block,
        location: otherResolve(10, 20),
      },
      result: {
        ...createStylingResult(otherDocument),
        imports: [otherReference],
      },
    }

    const otherImported = createImportedStyle(
      {
        kind: 'embedded',
        importerUri: otherDocument.uri,
        block: otherEmbedded.block,
      },
      [
        {
          importerUri: otherDocument.uri,
          reference: otherReference,
          targetUri: stylesheet.uri,
        },
      ],
      stylesheet,
    )

    const otherFramework: DocumentAnalysis = {
      kind: 'framework',
      document: otherDocument,
      adapterId: 'test-vue',
      result: {
        ...createFrameworkResult(otherDocument),
        styleBlocks: [otherEmbedded.block],
        externalStyleReferences: [],
      },
    }

    const project = createProject([embedded])

    const combined: ProjectStylesheetOrderSource = {
      ...project,
      effectiveDocuments: [...project.effectiveDocuments, otherFramework],
      effectiveEmbeddedStyles: [embedded, otherEmbedded],
      importedStyles: [otherImported, imported],
    }

    const firstOrder = getProjectStylesheetOrder(combined, document.uri)

    const secondOrder = getProjectStylesheetOrder(combined, otherDocument.uri)

    expect(firstOrder.status).toBe('complete')
    expect(secondOrder.status).toBe('complete')

    expect(firstOrder.orderedStyles).toHaveLength(2)
    expect(firstOrder.orderedStyles[0]?.analysis).toBe(imported)
    expect(firstOrder.orderedStyles[1]?.analysis).toBe(embedded)

    expect(secondOrder.orderedStyles).toHaveLength(2)
    expect(secondOrder.orderedStyles[0]?.analysis).toBe(otherImported)
    expect(secondOrder.orderedStyles[1]?.analysis).toBe(otherEmbedded)
  })
})
