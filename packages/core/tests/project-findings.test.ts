import type {
  AnalysisStatus,
  ComponentReference,
  EmbeddedStyleBlock,
  SourceDocument,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { collectAnalysisFindings } from '../src/analysis-findings.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import { createDocumentAnalysisIndex } from '../src/document-analysis-index.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ExternalTemplateAnalysis } from '../src/external-template-analysis.js'
import { collectProjectFindings } from '../src/project-findings.js'
import { selectProjectInterpretation } from '../src/project-interpretation.js'
import { createSourceLocationResolver } from '../src/source.js'
import { projectStylingScopes } from '../src/style-scope-projection.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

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

const stylesheet: SourceDocument = {
  uri: 'file:///project/card.css',
  languageId: 'css',
  content: 'card',
}

function createFrameworkAnalysis(
  document: SourceDocument,
  status: AnalysisStatus = 'complete',
  styleBlocks: readonly EmbeddedStyleBlock[] = [],
): DocumentAnalysis {
  return {
    kind: 'framework',
    adapterId: 'test-framework',
    document,
    result: {
      ...createFrameworkResult(document, status),
      styleBlocks,
    },
  }
}

function createStylingAnalysis(
  document: SourceDocument,
  status: AnalysisStatus = 'complete',
  includeCustomProperties = true,
): DocumentAnalysis {
  return {
    kind: 'styling',
    adapterId: 'test-css',
    document,
    result: createStylingResult(document, status, includeCustomProperties),
  }
}

function createEmbeddedStyle(
  document: SourceDocument,
  status: AnalysisStatus = 'complete',
): EmbeddedStyleAnalysis {
  const location = createSourceLocationResolver(document)(0, document.content.length)

  const block: EmbeddedStyleBlock = {
    languageId: 'css',
    location,
    scopes: [{ kind: 'component', owner: location }],
  }

  return {
    block,
    adapterId: 'test-css',
    result: createStylingResult(document, status),
  }
}

function createExternalTemplate(
  owner: SourceDocument = component,
  status: AnalysisStatus = 'complete',
): ExternalTemplateAnalysis {
  const location = createSourceLocationResolver(owner)(0, owner.content.length)

  return {
    importerUri: owner.uri,
    targetUri: template.uri,
    adapterId: 'test-framework',
    reference: {
      specifier: './card.html',
      location,
      specifierLocation: location,
      component: location,
    },
    result: {
      documentUri: template.uri,
      status,
      diagnostics: [],
      classReferences: createFrameworkResult(template).classReferences.map((reference) => ({
        ...reference,
        component: location,
      })),
    },
  }
}

function createComponentReference(
  document: SourceDocument,
  owner: SourceDocument,
): ComponentReference {
  const location = createSourceLocationResolver(document)(0, document.content.length)
  const component = createSourceLocationResolver(owner)(0, owner.content.length)

  return {
    name: document.content,
    location,
    nameLocation: location,
    component,
    evidence: {
      kind: 'source',
      reason: 'Authored component reference',
      locations: [location],
    },
  }
}

function createExternalComponentTemplate(
  owner: SourceDocument = component,
  status: AnalysisStatus = 'complete',
): ExternalTemplateAnalysis {
  const external = createExternalTemplate(owner, status)

  return {
    ...external,
    result: {
      ...external.result,
      componentReferences: [createComponentReference(template, owner)],
    },
  }
}

describe('Project findings', () => {
  it('returns empty findings for an empty project', () => {
    expect(collectProjectFindings([], [], [])).toEqual(
      collectAnalysisFindings(createDocumentAnalysisIndex()),
    )
  })

  it('collects standalone styling and framework findings', () => {
    const findings = collectProjectFindings(
      [createStylingAnalysis(stylesheet), createFrameworkAnalysis(template)],
      [],
      [],
    )

    const styling = createStylingResult(stylesheet)

    expect(findings.styleRules).toEqual(styling.rules)
    expect(findings.classes.definitions).toEqual(styling.classDefinitions)
    expect(findings.classes.references).toEqual(createFrameworkResult(template).classReferences)
    expect(findings.classes.relationships).toHaveLength(1)
    expect(findings.customProperties.definitions).toEqual(styling.customProperties?.definitions)
    expect(findings.customProperties.references).toEqual(styling.customProperties?.references)
  })

  it('supports styling results without custom property findings', () => {
    const findings = collectProjectFindings(
      [createStylingAnalysis(stylesheet, 'complete', false)],
      [],
      [],
    )

    expect(findings.classes.definitions).toHaveLength(1)
    expect(findings.styleRules).toHaveLength(1)
    expect(findings.customProperties.definitions).toEqual([])
    expect(findings.customProperties.references).toEqual([])
  })

  it('collects embedded styles using original document locations', () => {
    const embedded = createEmbeddedStyle(component)

    const findings = collectProjectFindings(
      [createFrameworkAnalysis(component, 'complete', [embedded.block])],
      [embedded],
      [],
    )

    expect(findings.embeddedStyleBlocks).toEqual([embedded.block])
    expect(findings.styleRules).toEqual(embedded.result.rules)
    expect(findings.classes.definitions).toEqual(embedded.result.classDefinitions)
    expect(findings.classes.references).toHaveLength(1)
    expect(findings.classes.relationships).toHaveLength(1)
    expect(findings.styleRules[0]?.location.uri).toBe(component.uri)
  })

  it('combines multiple embedded styling results from the same document', () => {
    const first = createEmbeddedStyle(component)
    const second = createEmbeddedStyle(component)

    const findings = collectProjectFindings(
      [createFrameworkAnalysis(component, 'complete', [first.block, second.block])],
      [first, second],
      [],
    )

    expect(findings.styleRules).toHaveLength(2)
    expect(findings.classes.definitions).toHaveLength(2)
    expect(findings.customProperties.definitions).toHaveLength(2)
    expect(findings.customProperties.references).toHaveLength(2)
  })

  it('collects contextual template references and relationships', () => {
    const external = createExternalTemplate()

    const findings = collectProjectFindings([createStylingAnalysis(stylesheet)], [], [external])

    expect(findings.classes.references).toEqual(external.result.classReferences)
    expect(findings.classes.relationships).toHaveLength(1)
    expect(findings.classes.relationships[0]?.reference.component).toEqual(
      external.reference.component,
    )
    expect(findings.classes.references[0]?.location.uri).toBe(template.uri)
  })

  it('preserves independent component owners for shared templates', () => {
    const secondOwner = {
      ...component,
      uri: 'file:///project/Badge.vue',
    }

    const first = createExternalTemplate()
    const second = createExternalTemplate(secondOwner)

    const findings = collectProjectFindings(
      [createStylingAnalysis(stylesheet)],
      [],
      [first, second],
    )

    expect(findings.classes.references).toEqual([
      ...first.result.classReferences,
      ...second.result.classReferences,
    ])
    expect(findings.classes.relationships).toHaveLength(2)
    expect(findings.classes.references.map(({ component }) => component)).toEqual([
      first.reference.component,
      second.reference.component,
    ])
  })

  it('combines document and contextual component references in order', () => {
    const inline = createComponentReference(component, component)
    const external = createExternalComponentTemplate()
    const document: DocumentAnalysis = {
      kind: 'framework',
      adapterId: 'test-framework',
      document: component,
      result: {
        ...createFrameworkResult(component),
        componentReferences: [inline],
      },
    }

    const findings = collectProjectFindings([document], [], [external])

    expect(findings.components.references).toEqual([
      inline,
      ...(external.result.componentReferences ?? []),
    ])
    expect(findings.components.references).toHaveLength(2)
    expect(findings.components.declarations).toEqual([])
  })

  it('preserves independent component reference owners for shared templates', () => {
    const secondOwner = {
      ...component,
      uri: 'file:///project/Badge.vue',
    }

    const first = createExternalComponentTemplate()
    const second = createExternalComponentTemplate(secondOwner)

    const findings = collectProjectFindings([], [], [first, second])
    const references = findings.components.references

    expect(references).toEqual([
      ...(first.result.componentReferences ?? []),
      ...(second.result.componentReferences ?? []),
    ])
    expect(references).toHaveLength(2)
    expect(references.map(({ component }) => component)).toEqual([
      first.reference.component,
      second.reference.component,
    ])
    expect(references[0]?.location).toEqual(references[1]?.location)
    expect(references[0]?.component).not.toEqual(references[1]?.component)
  })

  it('includes partial contextual component references', () => {
    const external = createExternalComponentTemplate(component, 'partial')

    const findings = collectProjectFindings([], [], [external])

    expect(findings.components.references).toHaveLength(1)
    expect(findings.components.references).toEqual(external.result.componentReferences)
  })

  it('excludes failed contextual component references', () => {
    const external = createExternalComponentTemplate(component, 'failed')

    const findings = collectProjectFindings([], [], [external])

    expect(findings.components.references).toEqual([])
  })

  it('supports contextual templates without available component references', () => {
    const absent = createExternalTemplate()
    const empty: ExternalTemplateAnalysis = {
      ...absent,
      result: {
        ...absent.result,
        componentReferences: [],
      },
    }

    expect(collectProjectFindings([], [], [absent, empty]).components.references).toEqual([])
  })

  it('includes partial contextual template findings', () => {
    const external = createExternalTemplate(component, 'partial')

    const findings = collectProjectFindings([], [], [external])

    expect(findings.classes.references).toEqual(external.result.classReferences)
  })

  it('excludes failed standalone analyses', () => {
    const findings = collectProjectFindings(
      [createStylingAnalysis(stylesheet, 'failed'), createFrameworkAnalysis(template, 'failed')],
      [],
      [],
    )

    expect(findings).toEqual(collectProjectFindings([], [], []))
  })

  it('excludes failed embedded styling findings', () => {
    const embedded = createEmbeddedStyle(component, 'failed')

    const findings = collectProjectFindings(
      [createFrameworkAnalysis(component, 'complete', [embedded.block])],
      [embedded],
      [],
    )

    expect(findings.embeddedStyleBlocks).toEqual([embedded.block])
    expect(findings.styleRules).toEqual([])
    expect(findings.classes.definitions).toEqual([])
    expect(findings.customProperties.definitions).toEqual([])
  })

  it('excludes embedded styles belonging to absent or failed documents', () => {
    const embedded = createEmbeddedStyle(component)

    const absent = collectProjectFindings([], [embedded], [])
    const failed = collectProjectFindings(
      [createFrameworkAnalysis(component, 'failed')],
      [embedded],
      [],
    )

    expect(absent).toEqual(collectProjectFindings([], [], []))
    expect(failed).toEqual(absent)
  })

  it('excludes failed contextual template findings', () => {
    const external = createExternalTemplate(component, 'failed')

    expect(collectProjectFindings([], [], [external])).toEqual(collectProjectFindings([], [], []))
  })

  it('excludes competing standalone template findings after interpretation selection', () => {
    const embedded = createEmbeddedStyle(template)
    const external = createExternalTemplate()

    const interpretation = selectProjectInterpretation(
      [
        createFrameworkAnalysis(template, 'complete', [embedded.block]),
        createStylingAnalysis(stylesheet),
      ],
      [external],
    )

    const findings = collectProjectFindings(interpretation.documents, [embedded], [external])

    expect(findings.embeddedStyleBlocks).toEqual([])
    expect(findings.styleRules).toEqual(createStylingResult(stylesheet).rules)
    expect(findings.classes.references).toEqual(external.result.classReferences)
    expect(findings.classes.relationships).toHaveLength(1)
  })

  it('preserves previous findings across subsequent collections', () => {
    const external = createExternalTemplate()
    const documents = Object.freeze([createStylingAnalysis(stylesheet)])
    const externalTemplates = Object.freeze([external])

    const previous = collectProjectFindings(documents, [], externalTemplates)
    const current = collectProjectFindings([], [], [])

    expect(current.classes.references).toEqual([])
    expect(current.classes.definitions).toEqual([])
    expect(previous.classes.references).toEqual(external.result.classReferences)
    expect(previous.classes.definitions).toHaveLength(1)
    expect(previous.classes.relationships).toHaveLength(1)
    expect(documents).toHaveLength(1)
    expect(externalTemplates).toHaveLength(1)
  })
})

describe('Contextual project findings', () => {
  const authored = createStylingResult(stylesheet)

  const card = projectStylingScopes(authored, [
    {
      kind: 'component',
      owner: createSourceLocationResolver(component)(0, 4),
    },
  ])

  const badge = projectStylingScopes(authored, [
    {
      kind: 'component',
      owner: createSourceLocationResolver({
        ...component,
        uri: 'file:///project/Badge.vue',
      })(0, 4),
    },
  ])

  it('includes contextual styling findings', () => {
    const findings = collectProjectFindings([], [], [], [card])

    expect(findings.styleRules).toEqual(card.rules)
    expect(findings.classes.definitions).toEqual(card.classDefinitions)
    expect(findings.customProperties.definitions).toEqual(card.customProperties?.definitions)
    expect(findings.customProperties.references).toEqual(card.customProperties?.references)
  })

  it('preserves standalone and independent contextual interpretations', () => {
    const findings = collectProjectFindings(
      [createStylingAnalysis(stylesheet)],
      [],
      [],
      [card, badge],
    )

    expect(findings.styleRules).toEqual([...authored.rules, ...card.rules, ...badge.rules])

    expect(findings.classes.definitions).toHaveLength(3)
    expect(findings.customProperties.definitions).toHaveLength(3)
    expect(findings.customProperties.references).toHaveLength(3)
    expect(findings.customProperties.potentiallyUnresolvedReferences).toHaveLength(3)
  })

  it('deduplicates equivalent contextual interpretations', () => {
    const equivalent = projectStylingScopes(
      createStylingResult(stylesheet),
      card.rules[0]?.scopes ?? [],
    )

    expect(equivalent).not.toBe(card)
    expect(equivalent).toEqual(card)

    const findings = collectProjectFindings([], [], [], [card, equivalent, card])

    expect(findings.styleRules).toEqual(card.rules)
    expect(findings.classes.definitions).toHaveLength(1)
    expect(findings.customProperties.definitions).toHaveLength(1)
    expect(findings.customProperties.references).toHaveLength(1)
  })

  it('deduplicates contextual interpretations matching standalone findings', () => {
    const findings = collectProjectFindings([createStylingAnalysis(stylesheet)], [], [], [authored])

    expect(findings).toEqual(collectProjectFindings([createStylingAnalysis(stylesheet)], [], []))
  })

  it('preserves different normalized interpretations of the same source', () => {
    const alternative = {
      ...card,
      classDefinitions: card.classDefinitions.map((definition) => ({
        ...definition,
        name: 'alternative',
      })),
    }

    const findings = collectProjectFindings([], [], [], [card, alternative])

    expect(findings.classes.definitions.map(({ name }) => name)).toEqual(['card', 'alternative'])
  })

  it('deduplicates equivalent findings with different diagnostics', () => {
    const partial = {
      ...card,
      status: 'partial' as const,
      diagnostics: [
        {
          code: 'test-partial',
          severity: 'warning' as const,
          message: 'Incomplete interpretation',
          source: 'test-css',
        },
      ],
    }

    expect(collectProjectFindings([], [], [], [card, partial])).toEqual(
      collectProjectFindings([], [], [], [card]),
    )
  })

  it('includes partial contextual styling findings', () => {
    const partial = {
      ...card,
      status: 'partial' as const,
    }

    expect(collectProjectFindings([], [], [], [partial])).toEqual(
      collectProjectFindings([], [], [], [card]),
    )
  })

  it('excludes failed contextual styling findings', () => {
    const failed = {
      ...card,
      status: 'failed' as const,
    }

    expect(collectProjectFindings([], [], [], [failed])).toEqual(collectProjectFindings([], [], []))
  })

  it('collects relationships with contextual template references', () => {
    const external = createExternalTemplate()

    const findings = collectProjectFindings([], [], [external], [card])

    expect(findings.classes.relationships).toHaveLength(1)
    expect(findings.classes.relationships[0]?.definition).toEqual(card.classDefinitions[0])
    expect(findings.classes.relationships[0]?.reference).toEqual(external.result.classReferences[0])
  })

  it('preserves previous contextual findings across collections', () => {
    const contextual = Object.freeze([card, badge])

    const previous = collectProjectFindings([], [], [], contextual)
    const current = collectProjectFindings([], [], [], [badge])

    expect(previous.styleRules).toEqual([...card.rules, ...badge.rules])

    expect(current.styleRules).toEqual(badge.rules)
    expect(previous.classes.definitions).toHaveLength(2)
    expect(current.classes.definitions).toHaveLength(1)
    expect(contextual).toHaveLength(2)
  })
})
