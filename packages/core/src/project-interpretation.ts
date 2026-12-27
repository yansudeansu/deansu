import type { DocumentAnalysis } from './document-analysis.js'
import type { ExternalTemplateAnalysis } from './external-template-analysis.js'
import type { ProjectResourceRelationship } from './project-resources.js'

export interface ProjectInterpretation {
  readonly documents: readonly DocumentAnalysis[]
  readonly contextualTemplateUris: ReadonlySet<string>
}

export function selectProjectInterpretation(
  analyses: readonly DocumentAnalysis[],
  externalTemplates: readonly ExternalTemplateAnalysis[],
): ProjectInterpretation {
  const contextualTemplateUris = new Set(
    externalTemplates
      .filter(({ result }) => result.status !== 'failed')
      .map(({ targetUri }) => targetUri),
  )

  return {
    documents: Object.freeze(
      analyses.filter(
        (analysis) =>
          analysis.kind !== 'framework' || !contextualTemplateUris.has(analysis.document.uri),
      ),
    ),
    contextualTemplateUris,
  }
}

/**
 * Selects stylesheet relationships belonging to effective document
 * interpretations while retaining external template discovery evidence.
 *
 * External template relationships are retained because contextual
 * template analysis does not currently discover nested resources.
 */
export function selectProjectResourceRelationships(
  interpretation: ProjectInterpretation,
  relationships: readonly ProjectResourceRelationship[],
): readonly ProjectResourceRelationship[] {
  const effectiveUris = new Set(interpretation.documents.map(({ document }) => document.uri))

  return Object.freeze(
    relationships.filter(
      ({ importerUri, resource }) =>
        resource.kind === 'external-template' || effectiveUris.has(importerUri),
    ),
  )
}
