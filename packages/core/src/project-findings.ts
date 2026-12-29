import type { ClassReference, StylingAnalysisResult } from '@deansu/contracts'
import { collectAnalysisFindings, type AnalysisFindings } from './analysis-findings.js'
import { createClassIndex } from './class-index.js'
import { createCustomPropertyIndex } from './custom-property-index.js'
import type { DocumentAnalysis } from './document-analysis.js'
import type { EmbeddedStyleAnalysis } from './embedded-style-analysis.js'
import type { ExternalTemplateAnalysis } from './external-template-analysis.js'
import { getStylingFindingsKey } from './style-identity.js'

export function collectProjectFindings(
  documents: readonly DocumentAnalysis[],
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
  externalTemplates: readonly ExternalTemplateAnalysis[],
  contextualStyles: readonly StylingAnalysisResult[] = [],
): AnalysisFindings {
  const classes = createClassIndex()
  const customProperties = createCustomPropertyIndex()
  const stylingResults: StylingAnalysisResult[] = []
  const referencesByUri = new Map<string, ClassReference[]>()

  function addReferences(uri: string, references: readonly ClassReference[]): void {
    const existing = referencesByUri.get(uri) ?? []

    referencesByUri.set(uri, [...existing, ...references])
  }

  for (const analysis of documents) {
    if (analysis.result.status === 'failed') {
      continue
    }

    if (analysis.kind === 'styling') {
      stylingResults.push(analysis.result)
    } else {
      addReferences(analysis.document.uri, analysis.result.classReferences)
    }
  }

  const effectiveUris = new Set(
    documents
      .filter(({ result }) => result.status !== 'failed')
      .map(({ document }) => document.uri),
  )

  for (const { block, result } of embeddedStyles) {
    if (result.status !== 'failed' && effectiveUris.has(block.location.uri)) {
      stylingResults.push(result)
    }
  }

  for (const { targetUri, result } of externalTemplates) {
    if (result.status !== 'failed') {
      addReferences(targetUri, result.classReferences)
    }
  }

  const knownInterpretations = new Set(stylingResults.map(getStylingFindingsKey))

  for (const result of contextualStyles) {
    if (result.status === 'failed') {
      continue
    }

    const key = getStylingFindingsKey(result)

    if (!knownInterpretations.has(key)) {
      knownInterpretations.add(key)
      stylingResults.push(result)
    }
  }

  const stylingByUri = new Map<string, StylingAnalysisResult[]>()

  for (const result of stylingResults) {
    const existing = stylingByUri.get(result.documentUri) ?? []

    stylingByUri.set(result.documentUri, [...existing, result])
  }

  const findingUris = new Set([...stylingByUri.keys(), ...referencesByUri.keys()])

  for (const uri of findingUris) {
    const results = stylingByUri.get(uri) ?? []

    classes.register({
      documentUri: uri,
      classDefinitions: results.flatMap(({ classDefinitions }) => classDefinitions),
      classReferences: referencesByUri.get(uri) ?? [],
    })

    const properties = results.flatMap(({ customProperties }) =>
      customProperties ? [customProperties] : [],
    )

    if (properties.length > 0) {
      customProperties.register({
        documentUri: uri,
        definitions: properties.flatMap(({ definitions }) => definitions),
        references: properties.flatMap(({ references }) => references),
      })
    }
  }

  const findings = collectAnalysisFindings({
    classIndex: classes,
    customPropertyIndex: customProperties,
    list: () => documents,
    listStyleRules: () => stylingResults.flatMap(({ rules }) => rules),
  })

  return {
    ...findings,
    components: {
      ...findings.components,
      references: [
        ...findings.components.references,
        ...externalTemplates.flatMap(({ result }) =>
          result.status !== 'failed' ? (result.componentReferences ?? []) : [],
        ),
      ],
    },
  }
}
