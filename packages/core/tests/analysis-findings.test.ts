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
