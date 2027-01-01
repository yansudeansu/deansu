import { explainContextualApplicability } from '../src/contextual-applicability-explanation.js'
import type { ContextualStylesheetOccurrence } from '../src/contextual-stylesheets.js'
import { refineContextualStyleConflict } from '../src/contextual-conflict.js'
import { explainContextualConflict } from '../src/contextual-conflict-explanation.js'
import { formatContextualExplanationEnglish } from '../src/contextual-explanation-english.js'
import { collectContextualConflicts } from '../src/contextual-conflicts.js'
import { detectPotentialStyleConflicts } from '../src/style-conflict.js'
import { createDeclaration } from './fixtures/custom-property.js'
import type {
  MarkupElement,
  SelectorBoundary,
  SourceDocument,
  SourceLocation,
  StyleRule,
  StyleSelector,
  StylesheetImport,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  isContextualExplanationFamily,
  type ContextualExplanation,
} from '../src/contextual-explanation.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import type { ExternalTemplateAnalysis } from '../src/external-template-analysis.js'
import { collectMarkupContexts, type MarkupTarget } from '../src/markup-context.js'
import {
  evaluateContextualRuleApplicability,
  evaluateContextualSelectorApplicability,
} from '../src/contextual-applicability.js'
import {
  getContextualSelectorBoundaries,
  getMarkupTargetComponent,
} from '../src/contextual-style-scope.js'
import type { ComponentStyleBoundaryAnalysis } from '../src/component-style-boundaries.js'
import {
  collectContextualStylesheets,
  evaluateStylesheetResourceAssociation,
} from '../src/contextual-stylesheets.js'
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

function formatApplicability(explanation: ContextualExplanation): string {
  if (!isContextualExplanationFamily(explanation, 'applicability')) {
    throw new Error('Expected applicability explanation')
  }

  return formatContextualExplanationEnglish(explanation)
}

describe('Authored stylesheet ordering', () => {
  it('returns complete empty ordering for a document without stylesheets', () => {
    const order = getProjectStylesheetOrder(createProject(), document.uri)

    expect(order).toEqual({
      documentUri: document.uri,
      status: 'complete',
      limitations: [],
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
      limitations: [{ reason: 'framework-unavailable', documentUri: uri }],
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

  it('preserves incomplete framework interpretation evidence', () => {
    const framework: DocumentAnalysis = {
      kind: 'framework',
      document,
      adapterId: 'test-html',
      result: {
        ...createFrameworkResult(document, 'partial'),
        externalStyleReferences: [],
      },
    }

    const order = getProjectStylesheetOrder(
      {
        ...createProject(),
        effectiveDocuments: [framework],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.limitations).toEqual([
      {
        reason: 'framework-incomplete',
        documentUri: document.uri,
      },
    ])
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
    expect(order.limitations).toEqual([
      {
        reason: 'external-discovery-unavailable',
        documentUri: document.uri,
      },
    ])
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
      expect(order.limitations).toEqual([
        {
          reason: 'root-interpretation-unavailable',
          root: { kind: 'external', relationship },
        },
      ])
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
    expect(order.limitations).toEqual([
      {
        reason: 'root-interpretation-failed',
        root: { kind: 'embedded', analysis: embedded },
      },
    ])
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
    expect(order.limitations).toEqual([
      {
        reason: 'stylesheet-interpretation-incomplete',
        root: { kind: 'embedded', analysis: embedded },
        importChain: [],
      },
    ])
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
    expect(order.limitations).toEqual([
      {
        reason: 'import-discovery-unavailable',
        root: { kind: 'embedded', analysis: embedded },
        importChain: [],
      },
    ])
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
      expect(order.limitations).toEqual([
        {
          reason: 'import-unsupported',
          root: { kind: 'embedded', analysis: embedded },
          importChain: [],
          reference,
          diagnostic: {
            code:
              reference.placement === 'late'
                ? 'stylesheet-import-late'
                : 'stylesheet-import-modifiers-unsupported',
            message:
              reference.placement === 'late'
                ? 'Imports must precede other style rules'
                : 'Import layers and conditions are not resolved yet',
            severity: 'warning',
            source: 'stylesheet-imports',
            location: reference.location,
          },
        },
      ])

      const limitation = order.limitations[0]

      if (limitation?.reason !== 'import-unsupported') {
        throw new Error('Expected unsupported import evidence')
      }

      expect(limitation.reference).toBe(reference)
      expect(Object.isFrozen(order.limitations)).toBe(true)
      expect(Object.isFrozen(limitation)).toBe(true)
      expect(Object.isFrozen(limitation.importChain)).toBe(true)
      expect(Object.isFrozen(limitation.diagnostic)).toBe(true)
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
    expect(order.limitations).toEqual([
      {
        reason: 'imported-interpretation-unavailable',
        root: { kind: 'embedded', analysis: embedded },
        importChain: [],
        reference,
      },
    ])
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])
  })

  it('retains failed imported stylesheet interpretation evidence', () => {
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

    const failed: ImportedStyleAnalysis = {
      ...imported,
      result: {
        ...imported.result,
        status: 'failed',
        rules: [],
        classDefinitions: [],
      },
    }

    const order = getProjectStylesheetOrder(
      {
        ...createProject([embedded]),
        importedStyles: [failed],
      },
      document.uri,
    )

    expect(order.status).toBe('incomplete')
    expect(order.limitations).toEqual([
      {
        reason: 'imported-interpretation-failed',
        root: { kind: 'embedded', analysis: embedded },
        analysis: failed,
      },
    ])
    expect(order.orderedStyles).toEqual([{ kind: 'embedded', analysis: embedded }])

    const limitation = order.limitations[0]

    if (limitation?.reason !== 'imported-interpretation-failed') {
      throw new Error('Expected failed imported interpretation evidence')
    }

    expect(limitation.analysis).toBe(failed)
    expect(Object.isFrozen(limitation)).toBe(true)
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
    expect(order.limitations).toEqual([
      {
        reason: 'imported-interpretation-unavailable',
        root: { kind: 'embedded', analysis: embedded },
        importChain: imported.importChain,
        reference: nested,
      },
    ])

    const limitation = order.limitations[0]

    if (limitation?.reason !== 'imported-interpretation-unavailable') {
      throw new Error('Expected unavailable nested import evidence')
    }

    expect(limitation.reference).toBe(nested)
    expect(limitation.importChain[0]).toBe(imported.importChain[0])
    expect(Object.isFrozen(limitation.importChain)).toBe(true)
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
      limitations: [{ reason: 'framework-unavailable', documentUri: document.uri }],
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
    expect(order.limitations).toEqual([
      {
        reason: 'import-resolution-restricted',
        root: { kind: 'embedded', analysis: embedded },
        importChain: [],
        reference,
      },
    ])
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
    expect(order.limitations).toEqual([
      {
        reason: 'occurrence-mismatch',
        resourceKind: 'embedded',
        authored: [embedded.block],
        available: [],
      },
    ])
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
    expect(order.limitations).toEqual([
      {
        reason: 'occurrence-mismatch',
        resourceKind: 'external',
        authored: [external.reference],
        available: [],
      },
    ])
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

describe('Framework stylesheet provenance isolation', () => {
  it.each(['react', undefined])(
    'rejects embedded interpretation substitution with provenance %s',
    (frameworkId) => {
      const base = createEmbeddedStyle(10)

      const authored: EmbeddedStyleAnalysis = {
        ...base,
        block: { ...base.block, frameworkId: 'angular' },
      }

      const substitute: EmbeddedStyleAnalysis = {
        ...base,
        block: {
          ...base.block,
          ...(frameworkId === undefined ? {} : { frameworkId }),
        },
      }

      const order = getProjectStylesheetOrder(
        {
          ...createProject([authored]),
          effectiveEmbeddedStyles: [substitute],
        },
        document.uri,
      )

      expect(order.status).toBe('incomplete')
      expect(order.limitations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            reason: 'occurrence-mismatch',
            resourceKind: 'embedded',
          }),
        ]),
      )
    },
  )

  it.each(['react', undefined])(
    'rejects external interpretation substitution with provenance %s',
    (frameworkId) => {
      const base = createExternalStyle(10)

      const authored: ExternalStyleAnalysis = {
        ...base,
        reference: { ...base.reference, frameworkId: 'angular' },
      }

      const substitute: ExternalStyleAnalysis = {
        ...base,
        reference: {
          ...base.reference,
          ...(frameworkId === undefined ? {} : { frameworkId }),
        },
      }

      const order = getProjectStylesheetOrder(
        {
          ...createProject([], [authored]),
          externalStyles: [substitute],
        },
        document.uri,
      )

      expect(order.status).toBe('incomplete')
      expect(order.orderedStyles).toEqual([])
      expect(order.limitations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            reason: 'root-interpretation-unavailable',
            root: expect.objectContaining({
              kind: 'external',
              relationship: createRelationship(authored),
            }),
          }),
        ]),
      )
    },
  )

  it.each([false, true])(
    'isolates imported styles across equivalent embedded roots (reverse: %s)',
    (reverse) => {
      const reference = createImport(document, stylesheet, 12)
      const base = createEmbeddedStyle(10)

      const angular: EmbeddedStyleAnalysis = {
        ...base,
        block: { ...base.block, frameworkId: 'angular' },
        result: { ...base.result, imports: [reference] },
      }

      const react: EmbeddedStyleAnalysis = {
        ...angular,
        block: { ...angular.block, frameworkId: 'react' },
      }

      const chain = [
        {
          importerUri: document.uri,
          reference,
          targetUri: stylesheet.uri,
        },
      ]

      const angularImported = createImportedStyle(
        {
          kind: 'embedded',
          importerUri: document.uri,
          block: { ...angular.block },
        },
        chain,
        stylesheet,
      )

      const reactImported = createImportedStyle(
        {
          kind: 'embedded',
          importerUri: document.uri,
          block: { ...react.block },
        },
        chain,
        stylesheet,
      )

      const roots = reverse ? [react, angular] : [angular, react]

      const order = getProjectStylesheetOrder(
        {
          ...createProject(roots),
          importedStyles: reverse
            ? [angularImported, reactImported]
            : [reactImported, angularImported],
        },
        document.uri,
      )

      expect(order.status).toBe('complete')
      expect(order.orderedStyles).toHaveLength(4)

      for (const [index, root] of roots.entries()) {
        const imported = root === angular ? angularImported : reactImported

        expect(order.orderedStyles[index * 2]?.analysis).toBe(imported)
        expect(order.orderedStyles[index * 2 + 1]?.analysis).toBe(root)
      }
    },
  )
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

describe('Contextual stylesheet associations', () => {
  function createContexts(project: ProjectStylesheetOrderSource) {
    return collectMarkupContexts(project.effectiveDocuments, [])
  }

  function createTemplate(offset: number): ExternalTemplateAnalysis {
    const template: SourceDocument = {
      uri: 'file:///project/shared.html',
      languageId: 'html',
      content: '<div></div>',
    }

    const component = resolve(offset, offset + 5)
    const location = resolve(offset + 5, offset + 10)

    return {
      importerUri: document.uri,
      targetUri: template.uri,
      adapterId: 'test-framework',
      reference: {
        specifier: './shared.html',
        location,
        specifierLocation: location,
        component,
      },
      result: createFrameworkResult(template),
    }
  }

  it('associates an empty stylesheet order with its markup context', () => {
    const project = createProject()
    const contexts = createContexts(project)
    const associations = collectContextualStylesheets(project, contexts)

    expect(associations).toHaveLength(1)
    expect(associations[0]?.context).toBe(contexts[0])
    expect(associations[0]?.order.status).toBe('complete')
    expect(associations[0]?.occurrences).toEqual([])
  })

  it('preserves authored embedded and external occurrences', () => {
    const external = createExternalStyle(10)
    const embedded = createEmbeddedStyle(30)
    const project = createProject([embedded], [external])

    const [association] = collectContextualStylesheets(project, createContexts(project))

    expect(association?.occurrences.map(({ occurrence }) => occurrence.analysis)).toEqual([
      external,
      embedded,
    ])

    expect(association?.occurrences.map(({ resource }) => resource)).toEqual([
      external.reference,
      embedded.block,
    ])

    expect(association?.occurrences.map(({ association }) => association)).toEqual([
      'established',
      'established',
    ])
  })

  it('distinguishes repeated external stylesheet occurrences', () => {
    const project = createProject([], [createExternalStyle(10), createExternalStyle(30)])

    const [association] = collectContextualStylesheets(project, createContexts(project))

    const occurrences = association?.occurrences ?? []

    expect(occurrences).toHaveLength(2)
    expect(new Set(occurrences.map(({ key }) => key)).size).toBe(2)
    expect(occurrences.map(({ authoredIndex }) => authoredIndex)).toEqual([0, 1])
  })

  it('preserves separate interpretations of shared external templates', () => {
    const project = createProject([createEmbeddedStyle(10)])
    const contexts = collectMarkupContexts([], [createTemplate(100), createTemplate(120)])

    const associations = collectContextualStylesheets(project, contexts)

    expect(associations).toHaveLength(2)
    expect(new Set(associations.map(({ contextKey }) => contextKey)).size).toBe(2)

    expect(associations[0]?.order).toBe(associations[1]?.order)

    const occurrences = associations.flatMap(({ occurrences }) => occurrences)

    expect(occurrences).toHaveLength(2)
    expect(new Set(occurrences.map(({ key }) => key)).size).toBe(2)
  })

  it('distinguishes component ownership within a shared source document', () => {
    const first = createTemplate(100)
    const second = createTemplate(120)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      block: {
        ...base.block,
        component: first.reference.component,
      },
    }

    const project = createProject([embedded])
    const contexts = collectMarkupContexts([], [first, second])
    const associations = collectContextualStylesheets(project, contexts)

    expect(associations.map(({ occurrences }) => occurrences[0]?.association)).toEqual([
      'established',
      'different-component',
    ])
  })

  it('preserves uncertainty for component styles in document-wide contexts', () => {
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      block: {
        ...base.block,
        component: resolve(100, 105),
      },
    }

    const project = createProject([embedded])
    const [association] = collectContextualStylesheets(project, createContexts(project))

    expect(association?.occurrences[0]?.association).toBe('uncertain')
  })

  it('preserves uncertainty for unowned resources in external templates', () => {
    const project = createProject([createEmbeddedStyle(10)])
    const contexts = collectMarkupContexts([], [createTemplate(100)])
    const [association] = collectContextualStylesheets(project, contexts)

    expect(association?.occurrences[0]?.association).toBe('uncertain')
  })

  it('does not establish association from an unrelated resource URI', () => {
    const project = createProject()
    const [context] = createContexts(project)

    if (context === undefined) {
      throw new Error('Expected markup context')
    }

    const base = createEmbeddedStyle(10)

    expect(
      evaluateStylesheetResourceAssociation(context, {
        ...base.block,
        location: {
          ...base.block.location,
          uri: 'file:///project/unrelated.html',
        },
      }),
    ).toBe('uncertain')
  })

  it('preserves imported stylesheet ownership and authored applicability', () => {
    const template = createTemplate(100)
    const reference = createImport(document, stylesheet, 12)
    const base = createEmbeddedStyle(10)

    const embedded: EmbeddedStyleAnalysis = {
      ...base,
      block: {
        ...base.block,
        component: template.reference.component,
        applicability: {
          conditions: [],
          limitations: [],
        },
      },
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

    const project = {
      ...createProject([embedded]),
      importedStyles: [imported],
    }

    const contexts = collectMarkupContexts([], [template])
    const [association] = collectContextualStylesheets(project, contexts)
    const occurrences = association?.occurrences ?? []

    expect(occurrences.map(({ occurrence }) => occurrence.kind)).toEqual(['imported', 'embedded'])

    expect(occurrences.map(({ association }) => association)).toEqual([
      'established',
      'established',
    ])

    for (const occurrence of occurrences) {
      expect(occurrence.resource).toBe(embedded.block)
      expect(occurrence.resource.applicability).toBe(embedded.block.applicability)
    }
  })

  it('freezes contextual association collections and entries', () => {
    const project = createProject([createEmbeddedStyle(10)])
    const associations = collectContextualStylesheets(project, createContexts(project))

    expect(Object.isFrozen(associations)).toBe(true)
    expect(Object.isFrozen(associations[0])).toBe(true)
    expect(Object.isFrozen(associations[0]?.occurrences)).toBe(true)
    expect(Object.isFrozen(associations[0]?.occurrences[0])).toBe(true)
  })
})

describe('Contextual style scope', () => {
  function createTarget(
    component?: SourceLocation,
    templateComponent?: SourceLocation,
  ): MarkupTarget {
    const element: MarkupElement = {
      origin: 'implicit',
      tagName: 'div',
      attributes: [],
      children: [],
      ...(component === undefined ? {} : { component }),
    }

    const project = createProject()
    const contexts = collectMarkupContexts(project.effectiveDocuments, [])

    const context = contexts[0]

    if (context === undefined) {
      throw new Error('Expected markup context')
    }

    if (templateComponent !== undefined) {
      const template: SourceDocument = {
        uri: 'file:///project/template.html',
        languageId: 'html',
        content: '<div></div>',
      }

      const location = resolve(150, 160)

      const analysis: ExternalTemplateAnalysis = {
        importerUri: document.uri,
        targetUri: template.uri,
        adapterId: 'test-framework',
        reference: {
          specifier: './template.html',
          location,
          specifierLocation: location,
          component: templateComponent,
        },
        result: {
          ...createFrameworkResult(template),
          elements: [element],
        },
      }

      const [external] = collectMarkupContexts([], [analysis])

      if (external === undefined) {
        throw new Error('Expected external template context')
      }

      return {
        context: external,
        element,
        path: [element],
      }
    }

    return {
      context: { ...context, elements: [element] },
      element,
      path: [element],
    }
  }

  it('resolves explicit element ownership', () => {
    const owner = resolve(100, 110)

    expect(getMarkupTargetComponent(createTarget(owner))).toBe(owner)
  })

  it('does not infer ownership from the document URI', () => {
    expect(getMarkupTargetComponent(createTarget())).toBeUndefined()
  })

  it('resolves ownership from an external template reference', () => {
    const owner = resolve(100, 110)

    expect(getMarkupTargetComponent(createTarget(undefined, owner))).toBe(owner)
  })

  it('preserves consistent external template ownership', () => {
    const owner = resolve(100, 110)

    expect(getMarkupTargetComponent(createTarget({ ...owner }, owner))).toBe(owner)
  })

  it('does not establish conflicting external template ownership', () => {
    expect(
      getMarkupTargetComponent(createTarget(resolve(100, 110), resolve(120, 130))),
    ).toBeUndefined()
  })

  it('distinguishes components declared in the same source document', () => {
    const first = resolve(100, 110)
    const second = resolve(120, 130)

    expect(getMarkupTargetComponent(createTarget(first))).toBe(first)
    expect(getMarkupTargetComponent(createTarget(second))).toBe(second)
  })
})

describe('Combined contextual applicability', () => {
  function createFixture() {
    const embedded = createEmbeddedStyle(10)
    const project = createProject([embedded])
    const framework = project.effectiveDocuments[0]

    if (framework?.kind !== 'framework') {
      throw new Error('Expected framework analysis')
    }

    const element: MarkupElement = {
      origin: 'authored',
      tagName: 'div',
      namespace: 'http://www.w3.org/1999/xhtml',
      structure: 'document',
      identity: 'native',
      attributes: [],
      children: [],
      location: resolve(100, 120),
      classEvidence: {
        established: ['card'],
        possible: ['active'],
        complete: true,
      },
      structuralEvidence: {
        presence: 'established',
        multiplicity: 'single',
        parent: 'unknown',
        children: 'established',
      },
    }

    const contexts = collectMarkupContexts(
      [
        {
          ...framework,
          result: {
            ...framework.result,
            elements: [element],
          },
        },
      ],
      [],
    )

    const context = contexts[0]
    const occurrence = collectContextualStylesheets(project, contexts)[0]?.occurrences[0]

    if (context === undefined || occurrence === undefined) {
      throw new Error('Expected contextual stylesheet occurrence')
    }

    const target: MarkupTarget = {
      context,
      element,
      path: [element],
    }

    function selector(name: string): StyleSelector {
      return {
        text: '.' + name,
        provenance: { kind: 'authored' },
        location: resolve(11, 12),
        specificity: [0, 1, 0],
        pattern: [
          {
            combinator: null,
            tests: [{ kind: 'class', name }],
          },
        ],
      }
    }

    const rule: StyleRule = {
      selectors: [selector('card'), selector('missing'), selector('active')],
      selectorOrigin: 'authored',
      declarations: [],
      conditions: [],
      scopes: [{ kind: 'global' }],
      layers: [],
      nesting: [],
      provenance: { kind: 'authored' },
      location: resolve(11, 19),
    }

    return { target, occurrence, rule, selector }
  }

  it('preserves established global scope compatibility', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      rule,
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('match')
  })

  it('preserves uncertainty for a component scope without target ownership', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        scopes: [{ kind: 'component', owner: resolve(150, 160) }],
      },
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('uncertain')

    const explanation = explainContextualApplicability(target, occurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'uncertain',
    })
    expect(explanation.parameters).toMatchObject({
      scopeKinds: ['component'],
      scopeCompatibility: result.scope.compatibility,
    })

    expect(formatApplicability(explanation)).toContain('its style scope is uncertain.')
  })

  it.each(['css-module', 'css-scope', 'shadow-root'] as const)(
    'does not establish global applicability for an unresolved %s scope',
    (kind) => {
      const { target, occurrence, rule, selector } = createFixture()

      const scopes: StyleRule['scopes'] =
        kind === 'css-module'
          ? [{ kind, moduleUri: 'file:///project/shared.css' }]
          : kind === 'css-scope'
            ? [{ kind, text: '.panel', location: resolve(12, 18) }]
            : [{ kind }]

      const result = evaluateContextualSelectorApplicability(
        target,
        occurrence,
        { ...rule, scopes },
        selector('card'),
        [],
      )

      expect(result.outcome).toBe('uncertain')
    },
  )

  it('preserves uncertainty for an empty scope collection', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      { ...rule, scopes: [] },
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('uncertain')

    const explanation = explainContextualApplicability(target, occurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'uncertain',
    })
    expect(explanation.parameters).toMatchObject({
      scopeKinds: [],
      scopeCompatibility: result.scope.compatibility,
    })
  })

  it('does not establish applicability from another component association', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      { ...occurrence, association: 'different-component' },
      rule,
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('uncertain')
  })

  it('preserves uncertainty for an unresolved resource association', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      { ...occurrence, association: 'uncertain' },
      rule,
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('uncertain')
  })

  it('establishes component scope for the exact owning component', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const owner = resolve(150, 160)
    const element = { ...target.element, component: owner }

    const result = evaluateContextualSelectorApplicability(
      { ...target, element, path: [element] },
      {
        ...occurrence,
        association: 'uncertain',
        resource: { ...occurrence.resource, component: owner },
      },
      {
        ...rule,
        scopes: [{ kind: 'component', owner }],
      },
      selector('card'),
      [],
    )

    expect(result.association).toBe('match')
    expect(result.scope.compatibility).toBe('potential')
    expect(result.outcome).toBe('match')
  })

  it.each([
    ['angular', 'component', 'potential', 'match'],
    ['react', 'component', 'restricted', 'outside-scope'],
    [undefined, 'component', 'potential', 'match'],
    ['react', 'global', 'potential', 'match'],
  ] as const)(
    'preserves framework ownership for %s with %s scope',
    (frameworkId, scopeKind, compatibility, outcome) => {
      const { target, occurrence, rule, selector } = createFixture()
      const owner = resolve(150, 160)

      const element = {
        ...target.element,
        component: owner,
        ...(frameworkId === undefined ? {} : { frameworkId }),
      }

      const result = evaluateContextualSelectorApplicability(
        { ...target, element, path: [element] },
        {
          ...occurrence,
          association: 'established',
          resource: {
            ...occurrence.resource,
            component: owner,
            frameworkId: 'angular',
          },
        },
        {
          ...rule,
          scopes: scopeKind === 'component' ? [{ kind: 'component', owner }] : [{ kind: 'global' }],
        },
        selector('card'),
        [],
      )

      expect(result.scope.compatibility).toBe(compatibility)
      expect(result.outcome).toBe(outcome)
    },
  )

  it('excludes ordinary scoped selectors from another component', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const owner = resolve(150, 160)
    const element = {
      ...target.element,
      component: resolve(170, 180),
    }

    const result = evaluateContextualSelectorApplicability(
      { ...target, element, path: [element] },
      {
        ...occurrence,
        association: 'uncertain',
        resource: { ...occurrence.resource, component: owner },
      },
      {
        ...rule,
        scopes: [{ kind: 'component', owner }],
      },
      selector('card'),
      [],
    )

    expect(result.selectorMatch).toBe('match')
    expect(result.scope.compatibility).toBe('restricted')
    expect(result.outcome).toBe('outside-scope')
  })

  it('does not confuse global reach with component ownership', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const element = {
      ...target.element,
      component: resolve(170, 180),
    }

    const result = evaluateContextualSelectorApplicability(
      { ...target, element, path: [element] },
      {
        ...occurrence,
        association: 'uncertain',
        resource: {
          ...occurrence.resource,
          component: resolve(150, 160),
        },
      },
      rule,
      selector('card'),
      [],
    )

    expect(result.scope.compatibility).toBe('potential')
    expect(result.association).toBe('uncertain')
    expect(result.outcome).toBe('uncertain')
  })

  it.each([undefined, 'screen', 'layer(theme)', 'supports(display: grid)'])(
    'preserves imported activation for modifiers %s',
    (modifiers) => {
      const { target, occurrence, rule, selector } = createFixture()
      const embedded = createEmbeddedStyle(10)
      const reference = {
        ...createImport(document, stylesheet, 12),
        ...(modifiers === undefined ? {} : { modifiers }),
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

      const importedOccurrence: ContextualStylesheetOccurrence = {
        ...occurrence,
        occurrence: {
          kind: 'imported',
          analysis: imported,
        },
      }

      const result = evaluateContextualSelectorApplicability(
        target,
        importedOccurrence,
        rule,
        selector('card'),
        [],
      )

      expect(result.activation).toBe(modifiers === undefined ? 'match' : 'unsupported')
      expect(result.outcome).toBe(modifiers === undefined ? 'match' : 'unsupported')

      const explanation = explainContextualApplicability(target, importedOccurrence, result)

      expect(explanation.reason).toEqual({
        family: 'applicability',
        code: modifiers === undefined ? 'match' : 'unsupported',
      })

      expect(result.importDiagnostics).toHaveLength(modifiers === undefined ? 0 : 1)
      expect(explanation.parameters).toMatchObject({
        activation: result.activation,
        importDiagnosticCodes: result.importDiagnostics.map(({ code }) => code),
      })

      const evidence = explanation.evidence.find((evidence) => evidence.kind === 'applicability')

      expect(evidence?.occurrence).toBe(importedOccurrence)
      expect(evidence?.applicability.importDiagnostics).toBe(result.importDiagnostics)

      if (modifiers !== undefined) {
        expect(formatApplicability(explanation)).toContain(
          'its stylesheet import could not be fully analyzed.',
        )
      }
    },
  )

  it('does not allow another component association to establish global reach', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const owner = resolve(150, 160)
    const element = {
      ...target.element,
      component: resolve(170, 180),
    }

    const results = evaluateContextualRuleApplicability(
      { ...target, element, path: [element] },
      {
        ...occurrence,
        association: 'different-component',
        resource: { ...occurrence.resource, component: owner },
      },
      {
        ...rule,
        selectors: [selector('card'), selector('active')],
      },
      [],
    )

    expect(results.map(({ outcome }) => outcome)).toEqual(['uncertain', 'uncertain'])
  })

  it('preserves independent scope exclusions across a selector list', () => {
    const { target, occurrence, rule } = createFixture()
    const owner = resolve(150, 160)
    const element = {
      ...target.element,
      component: resolve(170, 180),
    }

    const scopedTarget: MarkupTarget = {
      ...target,
      context: { ...target.context, elements: [element] },
      element,
      path: [element],
    }

    const scopedOccurrence: ContextualStylesheetOccurrence = {
      ...occurrence,
      association: 'different-component',
      resource: { ...occurrence.resource, component: owner },
    }

    const results = evaluateContextualRuleApplicability(
      scopedTarget,
      scopedOccurrence,
      {
        ...rule,
        scopes: [{ kind: 'component', owner }],
      },
      [],
    )

    expect(results.map(({ outcome }) => outcome)).toEqual([
      'outside-scope',
      'outside-scope',
      'outside-scope',
    ])

    expect(results.map(({ selectorMatch }) => selectorMatch)).toEqual([
      'match',
      'no-match',
      'conditional',
    ])

    const explanations = results.map((result) =>
      explainContextualApplicability(scopedTarget, scopedOccurrence, result),
    )

    expect(explanations.map(({ reason }) => reason)).toEqual(
      results.map(() => ({ family: 'applicability', code: 'outside-scope' })),
    )

    for (const [index, explanation] of explanations.entries()) {
      expect(explanation.parameters).toMatchObject({
        selectorMatch: results[index]?.selectorMatch,
        scopeCompatibility: 'restricted',
        scopeKinds: ['component'],
        boundaryKinds: [],
      })

      const evidence = explanation.evidence.find((evidence) => evidence.kind === 'applicability')

      expect(evidence?.occurrence).toBe(scopedOccurrence)
      expect(evidence?.applicability).toBe(results[index])
    }

    for (const explanation of explanations) {
      expect(formatApplicability(explanation)).toContain(
        'the selected element is outside its style scope.',
      )
    }
  })

  describe('Selector-specific boundary evidence', () => {
    function createBoundaryFixture() {
      const fixture = createFixture()
      const owner = resolve(150, 160)
      const scopes: StyleRule['scopes'] = [{ kind: 'component', owner }]

      const ordinary = fixture.selector('card')
      const crossing: StyleSelector = {
        ...ordinary,
        text: ':deep(.card)',
        location: resolve(20, 32),
      }

      const rule: StyleRule = {
        ...fixture.rule,
        scopes,
        selectors: [ordinary, crossing],
      }

      const occurrence = {
        ...fixture.occurrence,
        association: 'different-component' as const,
        resource: {
          ...fixture.occurrence.resource,
          component: owner,
          scopes,
        },
      }

      const boundary: SelectorBoundary = {
        kind: 'deep',
        framework: 'vue',
        owner,
        selectorLocation: crossing.location,
        location: crossing.location,
        argumentLocation: resolve(26, 31),
        evidence: {
          kind: 'inferred',
          reason: 'Potential styling boundary',
          locations: [owner, crossing.location],
        },
      }

      const interpretation: ComponentStyleBoundaryAnalysis = {
        component: owner,
        scopes,
        result: occurrence.occurrence.analysis.result,
        findings: {
          boundaries: [boundary],
          scopeAttributes: [],
        },
      }

      const element = {
        ...fixture.target.element,
        component: resolve(170, 180),
      }

      const target: MarkupTarget = {
        ...fixture.target,
        context: { ...fixture.target.context, elements: [element] },
        element,
        path: [element],
      }

      return {
        target,
        occurrence,
        rule,
        ordinary,
        crossing,
        boundary,
        interpretation,
      }
    }

    it('retains evidence only for the corresponding selector', () => {
      const { occurrence, ordinary, crossing, boundary, interpretation } = createBoundaryFixture()

      expect(getContextualSelectorBoundaries(occurrence, ordinary, [interpretation])).toEqual([])

      const boundaries = getContextualSelectorBoundaries(occurrence, crossing, [interpretation])

      expect(boundaries).toEqual([boundary])
      expect(boundaries[0]).toBe(boundary)
      expect(Object.isFrozen(boundaries)).toBe(true)
    })

    it('selects only boundaries belonging to the originating framework', () => {
      const { occurrence, crossing, boundary, interpretation } = createBoundaryFixture()

      const attributedOccurrence = {
        ...occurrence,
        resource: {
          ...occurrence.resource,
          frameworkId: 'vue',
        },
      }

      const matching = {
        ...interpretation,
        frameworkId: 'vue',
      }

      const unrelated = {
        ...interpretation,
        frameworkId: 'other',
      }

      expect(
        getContextualSelectorBoundaries(attributedOccurrence, crossing, [
          unrelated,
          interpretation,
          matching,
        ]),
      ).toEqual([boundary])

      expect(
        getContextualSelectorBoundaries(attributedOccurrence, crossing, [
          unrelated,
          interpretation,
        ]),
      ).toEqual([])
    })

    it('does not apply attributed boundaries to unattributed resources', () => {
      const { occurrence, crossing, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [
          {
            ...interpretation,
            frameworkId: 'vue',
          },
        ]),
      ).toEqual([])
    })

    it('does not grant selector reach through another framework interpretation', () => {
      const { target, occurrence, rule, interpretation } = createBoundaryFixture()

      const attributedOccurrence = {
        ...occurrence,
        resource: {
          ...occurrence.resource,
          frameworkId: 'vue',
        },
      }

      const unrelated = {
        ...interpretation,
        frameworkId: 'other',
      }

      const matching = {
        ...interpretation,
        frameworkId: 'vue',
      }

      const isolated = evaluateContextualRuleApplicability(target, attributedOccurrence, rule, [
        unrelated,
      ])

      expect(isolated.map(({ outcome }) => outcome)).toEqual(['outside-scope', 'outside-scope'])

      expect(isolated.map(({ scope }) => scope.boundaries.length)).toEqual([0, 0])

      const associated = evaluateContextualRuleApplicability(target, attributedOccurrence, rule, [
        unrelated,
        matching,
      ])

      expect(associated.map(({ outcome }) => outcome)).toEqual(['outside-scope', 'uncertain'])

      expect(associated.map(({ scope }) => scope.boundaries.length)).toEqual([0, 1])
    })

    it('does not grant boundary reach to neighboring selectors', () => {
      const { target, occurrence, rule, boundary, interpretation } = createBoundaryFixture()

      const results = evaluateContextualRuleApplicability(target, occurrence, rule, [
        interpretation,
      ])

      expect(results.map(({ outcome }) => outcome)).toEqual(['outside-scope', 'uncertain'])

      expect(results.map(({ scope }) => scope.boundaries.length)).toEqual([0, 1])

      const explanations = results.map((result) =>
        explainContextualApplicability(target, occurrence, result),
      )

      expect(explanations.map(({ reason }) => reason)).toEqual([
        { family: 'applicability', code: 'outside-scope' },
        { family: 'applicability', code: 'uncertain' },
      ])

      expect(explanations.map(({ parameters }) => parameters)).toMatchObject([
        { boundaryKinds: [] },
        { boundaryKinds: ['deep'], selectorMatch: 'uncertain' },
      ])

      expect(explanations.map(formatApplicability)).toEqual([
        '".card" does not apply because the selected element is outside its style scope.',
        'Whether ":deep(.card)" applies cannot be established because its stylesheet association is uncertain and it crosses a style boundary.',
      ])

      const evidence = explanations[1]?.evidence.find(
        (evidence) => evidence.kind === 'applicability',
      )

      expect(evidence?.applicability.scope.boundaries[0]).toBe(boundary)
    })

    it('deduplicates equivalent boundary evidence', () => {
      const { occurrence, crossing, boundary, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [interpretation, interpretation]),
      ).toEqual([boundary])
    })

    it('rejects interpretations belonging to another component', () => {
      const { occurrence, crossing, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [
          {
            ...interpretation,
            component: resolve(170, 180),
          },
        ]),
      ).toEqual([])
    })

    it('rejects boundary evidence belonging to another component', () => {
      const { occurrence, crossing, boundary, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [
          {
            ...interpretation,
            findings: {
              ...interpretation.findings,
              boundaries: [
                {
                  ...boundary,
                  owner: resolve(170, 180),
                },
              ],
            },
          },
        ]),
      ).toEqual([])
    })

    it('rejects interpretations with different stylesheet scopes', () => {
      const { occurrence, crossing, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [
          {
            ...interpretation,
            scopes: [{ kind: 'global' }],
          },
        ]),
      ).toEqual([])
    })

    it('rejects interpretations of another stylesheet', () => {
      const { occurrence, crossing, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [
          {
            ...interpretation,
            result: createStylingResult(stylesheet),
          },
        ]),
      ).toEqual([])
    })

    it('accepts structurally equivalent stylesheet interpretations', () => {
      const { occurrence, crossing, boundary, interpretation } = createBoundaryFixture()

      expect(
        getContextualSelectorBoundaries(occurrence, crossing, [
          {
            ...interpretation,
            result: { ...interpretation.result },
          },
        ]),
      ).toEqual([boundary])
    })
  })

  describe('Contextual conflict refinement', () => {
    function createConflictFixture(firstName = 'card', secondName = 'card') {
      const fixture = createFixture()

      const first: StyleRule = {
        ...fixture.rule,
        selectors: [
          {
            ...fixture.selector(firstName),
            subject: { pseudoElement: null },
          },
        ],
        declarations: [createDeclaration(document.uri, 'color', 'red', 30)],
      }

      const second: StyleRule = {
        ...fixture.rule,
        selectors: [
          {
            ...fixture.selector(secondName),
            location: resolve(40, 45),
            subject: { pseudoElement: null },
          },
        ],
        declarations: [createDeclaration(document.uri, 'color', 'blue', 50)],
        location: resolve(40, 70),
      }

      const conflicts = detectPotentialStyleConflicts([first, second])
      const conflict = conflicts[0]

      if (conflict === undefined || conflicts.length !== 1) {
        throw new Error('Expected one potential conflict')
      }

      const originalOccurrence = fixture.occurrence.occurrence

      if (originalOccurrence.kind !== 'embedded') {
        throw new Error('Expected an embedded stylesheet occurrence')
      }

      const occurrence = {
        ...fixture.occurrence,
        occurrence: {
          ...originalOccurrence,
          analysis: {
            ...originalOccurrence.analysis,
            result: {
              ...originalOccurrence.analysis.result,
              rules: [first, second],
            },
          },
        },
      }

      return {
        ...fixture,
        conflict,
        occurrence,
      }
    }

    it.each([
      [
        'card',
        'card',
        'established',
        '"color: red" from ".card" and "color: blue" from ".card" both apply to the selected',
      ],
      [
        'card',
        'missing',
        'excluded',
        'because "color: blue" from ".missing" does not match the selected element.',
      ],
      [
        'missing',
        'missing',
        'excluded',
        'because "color: red" from ".missing" does not match the selected element and "color: blue" from ".missing" does not match the selected element.',
      ],
      ['card', 'active', 'conditional', 'could compete over "color"'],
      ['active', 'active', 'conditional', 'when their required conditions are satisfied.'],
    ] as const)('refines %s and %s as %s', (firstName, secondName, expected, message) => {
      const { target, conflict, occurrence } = createConflictFixture(firstName, secondName)

      const result = refineContextualStyleConflict(target, conflict, occurrence, occurrence, [])

      expect(result.outcome).toBe(expected)
      expect(result.reason).toBe('candidate-applicability')
      expect(result.target).toBe(target)
      expect(result.conflict).toBe(conflict)
      expect(result.first.occurrence).toBe(occurrence)
      expect(result.second.occurrence).toBe(occurrence)
      expect(result.first.candidate).toBe(conflict.first)
      expect(result.second.candidate).toBe(conflict.second)
      expect(Object.isFrozen(result)).toBe(true)
      expect(Object.isFrozen(result.first)).toBe(true)
      expect(Object.isFrozen(result.second)).toBe(true)

      const explanation = explainContextualConflict(result)

      if (!isContextualExplanationFamily(explanation, 'conflict')) {
        throw new Error('Expected conflict explanation')
      }

      expect(formatContextualExplanationEnglish(explanation)).toContain(message)

      expect(explanation.reason).toEqual({
        family: 'conflict',
        code: expected,
      })

      expect(explanation.parameters).toMatchObject({
        reason: 'candidate-applicability',
        first: { applicability: result.first.applicability.outcome },
        second: { applicability: result.second.applicability.outcome },
      })
    })

    function createAggregationFixture(firstName = 'card', secondName = 'card') {
      const fixture = createConflictFixture(firstName, secondName)

      const project = createProject([fixture.occurrence.occurrence.analysis])

      const associations = collectContextualStylesheets(project, [fixture.target.context])

      const association = associations[0]

      if (association === undefined) {
        throw new Error('Expected contextual stylesheet association')
      }

      return { ...fixture, association }
    }

    it.each([
      ['card', 'card', 'established'],
      ['card', 'missing', 'excluded'],
      ['card', 'active', 'conditional'],
    ] as const)('aggregates %s and %s as %s', (first, second, expected) => {
      const { association } = createAggregationFixture(first, second)
      const results = collectContextualConflicts([association], [])

      expect(results).toHaveLength(1)
      expect(results[0]?.association).toBe(association)
      expect(results[0]?.conflicts.map(({ outcome }) => outcome)).toEqual([expected])
      expect(Object.isFrozen(results)).toBe(true)
      expect(Object.isFrozen(results[0])).toBe(true)
      expect(Object.isFrozen(results[0]?.conflicts)).toBe(true)
    })

    it('preserves repeated stylesheet occurrences independently', () => {
      const { association } = createAggregationFixture()
      const original = association.occurrences[0]

      if (original === undefined) {
        throw new Error('Expected stylesheet occurrence')
      }

      const repeated = {
        ...original,
        key: JSON.stringify([association.contextKey, 1]),
        authoredIndex: 1,
      }

      const results = collectContextualConflicts(
        [
          {
            ...association,
            occurrences: [original, repeated],
          },
        ],
        [],
      )

      const conflicts = results[0]?.conflicts ?? []

      expect(conflicts).toHaveLength(4)
      expect(conflicts.every(({ outcome }) => outcome === 'established')).toBe(true)

      expect(
        new Set(
          conflicts.map(({ first, second }) =>
            JSON.stringify([first.occurrence.key, second.occurrence.key]),
          ),
        ).size,
      ).toBe(4)
    })

    it('does not invent conflicts for a context without stylesheets', () => {
      const { association } = createAggregationFixture()

      const results = collectContextualConflicts([{ ...association, occurrences: [] }], [])

      expect(results).toHaveLength(1)
      expect(results[0]?.conflicts).toEqual([])
    })

    it('does not invent targets for unavailable markup', () => {
      const { association } = createAggregationFixture()

      const results = collectContextualConflicts(
        [
          {
            ...association,
            context: {
              ...association.context,
              status: 'unavailable',
              elements: [],
            },
          },
        ],
        [],
      )

      expect(results).toHaveLength(1)
      expect(results[0]?.conflicts).toEqual([])
    })

    it('returns an immutable empty result without contexts', () => {
      const results = collectContextualConflicts([], [])

      expect(results).toEqual([])
      expect(Object.isFrozen(results)).toBe(true)
    })

    it('explains conflicts excluded by mutually exclusive resource conditions', () => {
      const { target, conflict, occurrence } = createConflictFixture()

      const screenOccurrence: ContextualStylesheetOccurrence = {
        ...occurrence,
        resource: {
          ...occurrence.resource,
          applicability: {
            conditions: [
              {
                kind: 'media',
                text: 'screen',
                mediaType: 'screen',
                location: occurrence.resource.location,
              },
            ],
            limitations: [],
          },
        },
      }

      const printOccurrence: ContextualStylesheetOccurrence = {
        ...occurrence,
        resource: {
          ...occurrence.resource,
          applicability: {
            conditions: [
              {
                kind: 'media',
                text: 'print',
                mediaType: 'print',
                location: occurrence.resource.location,
              },
            ],
            limitations: [],
          },
        },
      }

      const result = refineContextualStyleConflict(
        target,
        conflict,
        screenOccurrence,
        printOccurrence,
        [],
      )

      expect(result.first.applicability.outcome).toBe('conditional')
      expect(result.second.applicability.outcome).toBe('conditional')
      expect(result.outcome).toBe('excluded')
      expect(result.reason).toBe('disjoint-conditions')

      const explanation = explainContextualConflict(result)

      if (!isContextualExplanationFamily(explanation, 'conflict')) {
        throw new Error('Expected conflict explanation')
      }

      expect(formatContextualExplanationEnglish(explanation)).toContain(
        'cannot compete in this context because their conditions are mutually exclusive.',
      )

      expect(explanation.reason).toEqual({
        family: 'conflict',
        code: 'excluded',
      })

      expect(explanation.parameters).toMatchObject({
        reason: 'disjoint-conditions',
        first: { applicability: 'conditional' },
        second: { applicability: 'conditional' },
      })
    })

    it('does not establish overlap across unrelated contexts', () => {
      const { target, conflict, occurrence } = createConflictFixture()

      const result = refineContextualStyleConflict(
        target,
        conflict,
        occurrence,
        { ...occurrence, contextKey: 'unrelated-context' },
        [],
      )

      expect(result.outcome).toBe('uncertain')
      expect(result.reason).toBe('unassociated-occurrences')

      const explanation = explainContextualConflict(result)

      if (!isContextualExplanationFamily(explanation, 'conflict')) {
        throw new Error('Expected conflict explanation')
      }

      expect(formatContextualExplanationEnglish(explanation)).toContain(
        'cannot be established because their stylesheet occurrences are not reliably associated with the selected context.',
      )

      expect(explanation.reason).toEqual({
        family: 'conflict',
        code: 'uncertain',
      })

      expect(explanation.parameters).toMatchObject({
        reason: 'unassociated-occurrences',
      })
    })

    it('does not establish overlap for an unrelated interpretation', () => {
      const { target, conflict, occurrence } = createConflictFixture()
      const unrelated = createFixture().occurrence

      const result = refineContextualStyleConflict(target, conflict, occurrence, unrelated, [])

      expect(result.outcome).toBe('uncertain')
      expect(result.reason).toBe('unassociated-occurrences')

      const explanation = explainContextualConflict(result)

      expect(explanation.reason).toEqual({
        family: 'conflict',
        code: 'uncertain',
      })

      expect(explanation.parameters).toMatchObject({
        reason: 'unassociated-occurrences',
      })
    })

    it('preserves uncertainty for incomplete markup', () => {
      const { target, conflict, occurrence } = createConflictFixture()

      const result = refineContextualStyleConflict(
        {
          ...target,
          context: { ...target.context, status: 'incomplete' },
        },
        conflict,
        occurrence,
        occurrence,
        [],
      )

      expect(result.outcome).toBe('uncertain')
      expect(result.reason).toBe('candidate-applicability')

      const explanation = explainContextualConflict(result)

      if (!isContextualExplanationFamily(explanation, 'conflict')) {
        throw new Error('Expected conflict explanation')
      }

      expect(formatContextualExplanationEnglish(explanation)).toContain(
        'cannot be established because their applicability is uncertain.',
      )

      expect(explanation.reason).toEqual({
        family: 'conflict',
        code: 'uncertain',
      })

      expect(explanation.parameters).toMatchObject({
        reason: 'candidate-applicability',
      })
    })
  })

  it('evaluates selector-list alternatives independently', () => {
    const { target, occurrence, rule } = createFixture()

    const results = evaluateContextualRuleApplicability(target, occurrence, rule, [])

    expect(results.map(({ outcome }) => outcome)).toEqual(['match', 'no-match', 'conditional'])
    expect(results.map(({ selector }) => selector)).toEqual(rule.selectors)
    expect(results[0]?.selector).toBe(rule.selectors[0])
    expect(Object.isFrozen(results)).toBe(true)
    expect(Object.isFrozen(results[0])).toBe(true)
  })

  it.each([
    ['disabled', 'no-match', 'inactive', 'the stylesheet is disabled.'],
    ['inert', 'no-match', 'inactive', 'the stylesheet is in an inert context.'],
    ['unsupported', 'unsupported', 'unsupported', 'its stylesheet has unsupported behavior.'],
  ] as const)(
    'preserves established matching independently of %s stylesheet activation',
    (kind, activation, outcome, message) => {
      const { target, occurrence, rule, selector } = createFixture()

      const limitedOccurrence: ContextualStylesheetOccurrence = {
        ...occurrence,
        resource: {
          ...occurrence.resource,
          applicability: {
            conditions: [],
            limitations: [
              {
                kind,
                location: resolve(10, 11),
                reason: 'Authored stylesheet applicability is limited.',
              },
            ],
          },
        },
      }

      const result = evaluateContextualSelectorApplicability(
        target,
        limitedOccurrence,
        rule,
        selector('card'),
        [],
      )

      expect(result.selectorMatch).toBe('match')
      expect(result.activation).toBe(activation)
      expect(result.outcome).toBe(outcome)

      const explanation = explainContextualApplicability(target, limitedOccurrence, result)

      expect(explanation.reason).toEqual({
        family: 'applicability',
        code: outcome,
      })

      expect(explanation.parameters).toMatchObject({
        selectorMatch: 'match',
        activation,
        resourceLimitations: [kind],
      })

      expect(formatApplicability(explanation)).toContain(message)
    },
  )

  it('retains authored rule conditions and their source evidence', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const condition = {
      kind: 'media',
      text: 'screen',
      mediaType: 'screen',
      location: resolve(12, 13),
    } as const

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      { ...rule, conditions: [condition] },
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('conditional')
    expect(result.selectorMatch).toBe('match')
    expect(result.conditions[0]).toBe(condition)
    expect(Object.isFrozen(result.conditions)).toBe(true)
  })

  it.each(['component', 'special', 'unknown'] as const)(
    'does not establish selector applicability for %s targets',
    (identity) => {
      const { target, occurrence, rule, selector } = createFixture()
      const element = { ...target.element, identity }

      for (const name of ['card', 'missing']) {
        const result = evaluateContextualSelectorApplicability(
          { ...target, element, path: [element] },
          occurrence,
          rule,
          selector(name),
          [],
        )

        expect(result.selectorMatch).toBe('uncertain')
        expect(result.outcome).toBe('uncertain')
      }
    },
  )

  it('does not establish matching from incomplete markup evidence', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const incompleteTarget: MarkupTarget = {
      ...target,
      context: { ...target.context, status: 'incomplete' },
    }

    const result = evaluateContextualSelectorApplicability(
      incompleteTarget,
      occurrence,
      rule,
      selector('missing'),
      [],
    )

    expect(result.outcome).toBe('uncertain')

    const explanation = explainContextualApplicability(incompleteTarget, occurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'uncertain',
    })

    expect(explanation.parameters).toMatchObject({
      selectorMatch: 'uncertain',
      presence: 'uncertain',
    })

    expect(formatApplicability(explanation)).toContain("the element's presence is uncertain.")
  })

  it.each(['conditional', 'inert', 'unknown'] as const)(
    'preserves %s element presence',
    (presence) => {
      const { target, occurrence, rule, selector } = createFixture()

      const element: MarkupElement = {
        ...target.element,
        structuralEvidence: {
          presence,
          multiplicity: 'single',
          parent: 'unknown',
          children: 'established',
        },
      }

      const presenceTarget: MarkupTarget = {
        ...target,
        context: { ...target.context, elements: [element] },
        element,
        path: [element],
      }

      const result = evaluateContextualSelectorApplicability(
        presenceTarget,
        occurrence,
        rule,
        selector('card'),
        [],
      )

      const expected =
        presence === 'inert' ? 'inactive' : presence === 'unknown' ? 'uncertain' : 'conditional'

      expect(result.outcome).toBe(expected)

      const explanation = explainContextualApplicability(presenceTarget, occurrence, result)

      expect(explanation.reason).toEqual({
        family: 'applicability',
        code: expected,
      })

      expect(explanation.parameters).toMatchObject({
        presence:
          presence === 'inert' ? 'no-match' : presence === 'unknown' ? 'uncertain' : 'conditional',
        activation: 'match',
        resourceLimitations: [],
      })

      const message =
        presence === 'inert'
          ? 'the element is not active in this context.'
          : presence === 'unknown'
            ? "the element's presence is uncertain."
            : 'the element is present.'

      expect(formatApplicability(explanation)).toContain(message)
    },
  )

  it('preserves unsupported selector interpretation', () => {
    const { target, occurrence, rule } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      rule,
      {
        text: ':has(.card)',
        provenance: { kind: 'authored' },
        location: resolve(11, 12),
        specificity: [0, 1, 0],
      },
      [],
    )

    expect(result.outcome).toBe('unsupported')

    const explanation = explainContextualApplicability(target, occurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'unsupported',
    })

    expect(explanation.parameters).toMatchObject({
      selectorMatch: 'unsupported',
      resourceLimitations: [],
      importDiagnosticCodes: [],
    })

    expect(formatApplicability(explanation)).toBe(
      'Whether ":has(.card)" applies cannot be established with the currently supported analysis.',
    )
  })

  it.each([
    ['card', 'match'],
    ['missing', 'no-match'],
    ['active', 'conditional'],
  ] as const)('evaluates authored nesting with enclosing class %s', (name, expected) => {
    const { target, occurrence, rule, selector } = createFixture()

    const parent = selector(name)
    const nested: StyleSelector = {
      ...selector('card'),
      text: '&.card',
      specificity: [0, 2, 0],
      pattern: [
        {
          combinator: null,
          tests: [
            {
              kind: 'functional',
              name: 'is',
              selectors: [
                [
                  {
                    combinator: null,
                    tests: [{ kind: 'class', name }],
                  },
                ],
              ],
            },
            { kind: 'class', name: 'card' },
          ],
        },
      ],
    }

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        selectors: [nested],
        nesting: [{ selectors: [parent], location: parent.location }],
      },
      nested,
      [],
    )

    expect(result.selectorMatch).toBe(expected)
    expect(result.outcome).toBe(expected)
  })

  it('preserves unsupported nested selector interpretation', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const parent = selector('card')
    const { pattern, ...authored } = selector('card')

    expect(pattern).toBeDefined()

    const nested: StyleSelector = {
      ...authored,
      text: '&:focus',
      specificity: [0, 2, 0],
    }

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        selectors: [nested],
        nesting: [{ selectors: [parent], location: parent.location }],
      },
      nested,
      [],
    )

    expect(result.selectorMatch).toBe('unsupported')
    expect(result.outcome).toBe('unsupported')
  })

  it.each([
    { name: 'card', expected: 'match' },
    { name: 'missing', expected: 'no-match' },
    { name: 'active', expected: 'conditional' },
  ])('evaluates supported inherited selector $name', ({ name, expected }) => {
    const { target, occurrence, rule, selector } = createFixture()
    const inherited = selector(name)

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        selectors: [inherited],
        selectorOrigin: 'inherited',
        nesting: [{ selectors: [inherited], location: inherited.location }],
      },
      inherited,
      [],
    )

    expect(result.selectorMatch).toBe(expected)
    expect(result.outcome).toBe(expected)
  })

  it('does not establish applicability for inconsistent inherited selectors', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const inherited = selector('card')
    const owner = selector('missing')

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        selectors: [inherited],
        selectorOrigin: 'inherited',
        nesting: [{ selectors: [owner], location: owner.location }],
      },
      inherited,
      [],
    )

    expect(result.selectorMatch).toBe('unsupported')
    expect(result.outcome).toBe('unsupported')
  })

  it('evaluates equivalent independent inherited selector evidence', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const inherited = selector('card')
    const owner = selector('card')

    expect(inherited).not.toBe(owner)
    expect(inherited).toEqual(owner)

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        selectors: [inherited],
        selectorOrigin: 'inherited',
        nesting: [{ selectors: [owner], location: owner.location }],
      },
      inherited,
      [],
    )

    expect(result.selectorMatch).toBe('match')
    expect(result.outcome).toBe('match')
  })

  it.each([
    'pattern',
    'missing-pattern',
    'specificity',
    'generated-provenance',
    'unknown-provenance',
  ] as const)(
    'does not establish applicability for inconsistent inherited selector %s evidence',
    (evidence) => {
      const { target, occurrence, rule, selector } = createFixture()
      const inherited = selector('card')
      const { pattern, ...withoutPattern } = inherited

      expect(pattern).toBeDefined()

      const alternativePattern = selector('missing').pattern

      if (alternativePattern === undefined) {
        throw new Error('Expected alternative selector pattern')
      }

      const owner: StyleSelector =
        evidence === 'pattern'
          ? { ...inherited, pattern: alternativePattern }
          : evidence === 'missing-pattern'
            ? withoutPattern
            : evidence === 'specificity'
              ? { ...inherited, specificity: [1, 0, 0] }
              : evidence === 'generated-provenance'
                ? {
                    ...inherited,
                    provenance: {
                      kind: 'generated',
                      originalLocations: [inherited.location],
                    },
                  }
                : { ...inherited, provenance: { kind: 'unknown' } }

      expect(owner.text).toBe(inherited.text)
      expect(owner.location).toEqual(inherited.location)

      const result = evaluateContextualSelectorApplicability(
        target,
        occurrence,
        {
          ...rule,
          selectors: [inherited],
          selectorOrigin: 'inherited',
          nesting: [{ selectors: [owner], location: owner.location }],
        },
        inherited,
        [],
      )

      expect(result.selectorMatch).toBe('unsupported')
      expect(result.outcome).toBe('unsupported')
    },
  )

  it('preserves unsupported inherited selector patterns', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const { pattern, ...inherited } = selector('card')

    expect(pattern).toBeDefined()

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      {
        ...rule,
        selectors: [inherited],
        selectorOrigin: 'inherited',
        nesting: [{ selectors: [inherited], location: inherited.location }],
      },
      inherited,
      [],
    )

    expect(result.selectorMatch).toBe('unsupported')
    expect(result.outcome).toBe('unsupported')
  })

  it('does not establish applicability for inherited selectors without enclosing context', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      { ...rule, selectorOrigin: 'inherited' },
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('unsupported')

    const explanation = explainContextualApplicability(target, occurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'unsupported',
    })
    expect(explanation.parameters).toMatchObject({
      selectorOrigin: 'inherited',
      nestingDepth: 0,
    })

    expect(formatApplicability(explanation)).toContain('its enclosing selector is unavailable.')
  })

  it('does not establish applicability with unknown nesting evidence', () => {
    const { target, occurrence, rule, selector } = createFixture()
    const { nesting, ...unresolvedRule } = rule
    expect(nesting).toEqual([])

    const result = evaluateContextualSelectorApplicability(
      target,
      occurrence,
      unresolvedRule,
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('unsupported')

    const explanation = explainContextualApplicability(target, occurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'unsupported',
    })
    expect(explanation.parameters).not.toHaveProperty('nestingDepth')

    expect(formatApplicability(explanation)).toContain('its nesting context is unavailable.')
  })

  it('does not reuse applicability from another markup context', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const unrelatedOccurrence = { ...occurrence, contextKey: 'unrelated-context' }

    const result = evaluateContextualSelectorApplicability(
      target,
      unrelatedOccurrence,
      rule,
      selector('missing'),
      [],
    )

    expect(result.outcome).toBe('uncertain')

    const explanation = explainContextualApplicability(target, unrelatedOccurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'uncertain',
    })

    expect(explanation.parameters).toMatchObject({
      association: 'uncertain',
      selectorMatch: 'no-match',
    })
  })

  it('does not establish inactivity from an unrelated resource', () => {
    const { target, occurrence, rule, selector } = createFixture()

    const unrelatedOccurrence: ContextualStylesheetOccurrence = {
      ...occurrence,
      resource: {
        ...occurrence.resource,
        location: {
          ...occurrence.resource.location,
          uri: 'file:///project/unrelated.html',
        },
        applicability: {
          conditions: [],
          limitations: [
            {
              kind: 'disabled',
              location: resolve(10, 11),
              reason: 'Unrelated disabled stylesheet',
            },
          ],
        },
      },
    }

    const result = evaluateContextualSelectorApplicability(
      target,
      unrelatedOccurrence,
      rule,
      selector('card'),
      [],
    )

    expect(result.outcome).toBe('uncertain')

    const explanation = explainContextualApplicability(target, unrelatedOccurrence, result)

    expect(explanation.reason).toEqual({
      family: 'applicability',
      code: 'uncertain',
    })

    expect(explanation.parameters).toMatchObject({
      association: 'uncertain',
      activation: 'no-match',
      resourceLimitations: ['disabled'],
    })

    const evidence = explanation.evidence.find((evidence) => evidence.kind === 'applicability')

    expect(evidence?.occurrence).toBe(unrelatedOccurrence)

    expect(formatApplicability(explanation)).toContain('its stylesheet association is uncertain.')
  })
})
