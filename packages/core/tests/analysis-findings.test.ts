import type {
  EmbeddedStyleBlock,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  SourceDocument,
  StylingAdapter,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { collectAnalysisFindings, createDocumentAnalysisIndex } from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const cssDocument = {
  uri: 'file:///styles.css',
  languageId: 'css',
  content: 'button',
} satisfies SourceDocument

const overrideDocument = {
  ...cssDocument,
  uri: 'file:///overrides.css',
} satisfies SourceDocument

const htmlDocument = {
  uri: 'file:///index.html',
  languageId: 'html',
  content: 'button',
} satisfies SourceDocument

function createStylingAdapter(color: string, includeCustomProperties = true): StylingAdapter {
  return {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze(document) {
      const result = createStylingResult(document, 'complete', includeCustomProperties)
      const [rule] = result.rules

      if (!rule) {
        throw new Error('Expected a style rule in the fixture')
      }

      const { location, provenance } = rule

      return {
        ...result,
        rules: [
          {
            ...rule,
            conditions: [],
            scopes: [],
            selectors: [
              {
                text: '.button',
                specificity: [0, 1, 0],
                subject: { pseudoElement: null },
                location,
                provenance,
              },
            ],
            declarations: [
              {
                property: 'color',
                normalizedProperty: 'color',
                value: color,
                important: false,
                location,
                provenance,
              },
            ],
          },
        ],
      }
    },
  }
}

function embeddedBlock(document: SourceDocument): EmbeddedStyleBlock {
  return {
    languageId: 'css',
    location: {
      uri: document.uri,
      range: {
        start: { line: 0, column: 0, offset: 0 },
        end: {
          line: 0,
          column: document.content.length,
          offset: document.content.length,
        },
      },
    },
    scopes: [],
  }
}

function createFrameworkAdapter(status: FrameworkAnalysisResult['status']): FrameworkAdapter {
  return {
    id: 'test-html',
    kind: 'framework',
    supportedLanguageIds: ['html'],
    analyze(document) {
      return {
        ...createFrameworkResult(document),
        status,
        styleBlocks: [embeddedBlock(document)],
      }
    },
  }
}

describe('collectAnalysisFindings', () => {
  it('returns empty findings for an empty document index', () => {
    expect(collectAnalysisFindings(createDocumentAnalysisIndex())).toEqual({
      styleRules: [],
      embeddedStyleBlocks: [],
      components: {
        declarations: [],
        references: [],
      },
      inlineStyles: [],
      classes: {
        definitions: [],
        references: [],
        relationships: [],
      },
      customProperties: {
        definitions: [],
        references: [],
        dependencies: [],
        potentiallyUnresolvedReferences: [],
        potentialCycles: [],
      },
      potentialStyleConflicts: [],
    })
  })

  it('collects cross-document relationships, embedded styles, and inferred conflicts', async () => {
    const index = createDocumentAnalysisIndex()

    await index.update(cssDocument, createStylingAdapter('red'))
    await index.update(overrideDocument, createStylingAdapter('blue', false))
    await index.update(htmlDocument, createFrameworkAdapter('partial'))

    const findings = collectAnalysisFindings(index)

    expect(findings.styleRules.map(({ location }) => location.uri)).toEqual([
      cssDocument.uri,
      overrideDocument.uri,
    ])

    expect(findings.embeddedStyleBlocks).toEqual([embeddedBlock(htmlDocument)])

    expect(findings.classes.definitions).toEqual([
      ...createStylingResult(cssDocument).classDefinitions,
      ...createStylingResult(overrideDocument).classDefinitions,
    ])

    expect(findings.classes.references).toEqual(createFrameworkResult(htmlDocument).classReferences)

    expect(findings.classes.relationships).toMatchObject([
      {
        definition: { name: 'button', location: { uri: cssDocument.uri } },
        reference: { name: 'button', location: { uri: htmlDocument.uri } },
        evidence: { kind: 'source' },
      },
      {
        definition: { name: 'button', location: { uri: overrideDocument.uri } },
        reference: { name: 'button', location: { uri: htmlDocument.uri } },
        evidence: { kind: 'source' },
      },
    ])

    const properties = createStylingResult(cssDocument).customProperties

    if (!properties) {
      throw new Error('Expected custom property findings in the fixture')
    }

    expect(findings.customProperties.definitions).toEqual(properties.definitions)
    expect(findings.customProperties.references).toEqual(properties.references)
    expect(findings.customProperties.potentiallyUnresolvedReferences).toHaveLength(1)
    expect(findings.customProperties.potentialCycles).toEqual([])

    expect(findings.potentialStyleConflicts).toMatchObject([
      {
        first: {
          declaration: { value: 'red', location: { uri: cssDocument.uri } },
        },
        second: {
          declaration: { value: 'blue', location: { uri: overrideDocument.uri } },
        },
        overlappingProperties: ['color'],
        evidence: { kind: 'inferred' },
      },
    ])
  })

  it('excludes failed analyses and removed documents without altering previous findings', async () => {
    const index = createDocumentAnalysisIndex()

    await index.update(cssDocument, createStylingAdapter('red'))
    await index.update(htmlDocument, createFrameworkAdapter('complete'))

    const previous = collectAnalysisFindings(index)

    await index.update(htmlDocument, createFrameworkAdapter('failed'))

    expect(index.get(htmlDocument.uri)?.result.status).toBe('failed')

    const failed = collectAnalysisFindings(index)

    expect(failed.embeddedStyleBlocks).toEqual([])
    expect(failed.classes.references).toEqual([])
    expect(failed.classes.relationships).toEqual([])
    expect(failed.classes.definitions).toHaveLength(1)
    expect(failed.styleRules).toHaveLength(1)

    expect(index.remove(cssDocument.uri)).toBe(true)

    expect(collectAnalysisFindings(index)).toEqual(
      collectAnalysisFindings(createDocumentAnalysisIndex()),
    )

    expect(previous.embeddedStyleBlocks).toEqual([embeddedBlock(htmlDocument)])
    expect(previous.styleRules).toHaveLength(1)
    expect(previous.classes.relationships).toHaveLength(1)
  })
})

describe('Framework discovery findings aggregation', () => {
  function createDiscoveryResult(
    document: SourceDocument,
    status: FrameworkAnalysisResult['status'],
  ) {
    const location = embeddedBlock(document).location

    return {
      ...createFrameworkResult(document),
      status,
      componentDeclarations: [
        {
          name: 'Example',
          location,
          evidence: {
            kind: 'inferred',
            reason: 'Component declaration evidence',
            locations: [location],
          },
        },
      ],
      componentReferences: [
        {
          name: 'Child',
          location,
          nameLocation: location,
          component: location,
          evidence: {
            kind: 'source',
            reason: 'Authored component reference',
            locations: [location],
          },
        },
      ],
      inlineStyles: [
        {
          location,
          element: location,
          component: location,
          entries: [
            {
              kind: 'static',
              property: 'color',
              value: 'red',
              location,
              propertyLocation: location,
              valueLocation: location,
            },
          ],
        },
      ],
    } satisfies FrameworkAnalysisResult
  }

  function createDiscoveryAdapter(status: FrameworkAnalysisResult['status']): FrameworkAdapter {
    return {
      ...createFrameworkAdapter(status),
      analyze(document) {
        return createDiscoveryResult(document, status)
      },
    }
  }

  it('collects discovery findings from complete and partial framework analyses', async () => {
    const index = createDocumentAnalysisIndex()

    const secondDocument = {
      ...htmlDocument,
      uri: 'file:///second.html',
    }

    await index.update(htmlDocument, createDiscoveryAdapter('complete'))
    await index.update(secondDocument, createDiscoveryAdapter('partial'))

    const complete = createDiscoveryResult(htmlDocument, 'complete')
    const partial = createDiscoveryResult(secondDocument, 'partial')

    const findings = collectAnalysisFindings(index)

    expect(findings.components.declarations).toEqual([
      ...complete.componentDeclarations,
      ...partial.componentDeclarations,
    ])

    expect(findings.components.references).toEqual([
      ...complete.componentReferences,
      ...partial.componentReferences,
    ])

    expect(findings.inlineStyles).toEqual([...complete.inlineStyles, ...partial.inlineStyles])
  })

  it('preserves compatibility with adapters without discovery findings', async () => {
    const index = createDocumentAnalysisIndex()

    await index.update(htmlDocument, createFrameworkAdapter('complete'))

    const findings = collectAnalysisFindings(index)

    expect(findings.components).toEqual({
      declarations: [],
      references: [],
    })

    expect(findings.inlineStyles).toEqual([])
    expect(findings.embeddedStyleBlocks).toEqual([embeddedBlock(htmlDocument)])
    expect(findings.classes.references).toEqual(createFrameworkResult(htmlDocument).classReferences)
  })

  it('excludes discovery findings from failed analyses', async () => {
    const index = createDocumentAnalysisIndex()

    await index.update(htmlDocument, createDiscoveryAdapter('complete'))

    const previous = collectAnalysisFindings(index)

    await index.update(htmlDocument, createDiscoveryAdapter('failed'))

    expect(index.get(htmlDocument.uri)?.result.status).toBe('failed')

    const findings = collectAnalysisFindings(index)

    expect(findings.components).toEqual({
      declarations: [],
      references: [],
    })

    expect(findings.inlineStyles).toEqual([])

    const expected = createDiscoveryResult(htmlDocument, 'complete')

    expect(previous.components.declarations).toEqual(expected.componentDeclarations)

    expect(previous.components.references).toEqual(expected.componentReferences)

    expect(previous.inlineStyles).toEqual(expected.inlineStyles)
  })

  it('removes discovery findings when their source document is removed', async () => {
    const index = createDocumentAnalysisIndex()

    const secondDocument = {
      ...htmlDocument,
      uri: 'file:///second.html',
    }

    await index.update(htmlDocument, createDiscoveryAdapter('complete'))
    await index.update(secondDocument, createDiscoveryAdapter('complete'))

    const previous = collectAnalysisFindings(index)

    expect(index.remove(htmlDocument.uri)).toBe(true)

    const findings = collectAnalysisFindings(index)
    const expected = createDiscoveryResult(secondDocument, 'complete')

    expect(findings.components.declarations).toEqual(expected.componentDeclarations)

    expect(findings.components.references).toEqual(expected.componentReferences)

    expect(findings.inlineStyles).toEqual(expected.inlineStyles)

    expect(previous.components.declarations).toHaveLength(2)
    expect(previous.components.references).toHaveLength(2)
    expect(previous.inlineStyles).toHaveLength(2)

    expect(index.remove(secondDocument.uri)).toBe(true)

    expect(collectAnalysisFindings(index)).toEqual(
      collectAnalysisFindings(createDocumentAnalysisIndex()),
    )
  })
})
