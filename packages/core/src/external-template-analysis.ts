import type {
  AnalysisDiagnostic,
  DocumentProvider,
  ExternalTemplateAnalysisResult,
  ExternalTemplateReference,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import { snapshotExternalTemplateResult } from './analysis-snapshot.js'
import type { DocumentAnalysis } from './document-analysis.js'
import type { ProjectResourceRelationship } from './project-resources.js'

export interface ExternalTemplateAnalysis {
  readonly importerUri: string
  readonly reference: ExternalTemplateReference
  readonly targetUri: string
  readonly adapterId: string | null
  readonly result: ExternalTemplateAnalysisResult
}

export interface ExternalTemplateAnalysisOptions {
  readonly registry: AdapterRegistry
  readonly provider: DocumentProvider
}

function failedResult(
  documentUri: string,
  diagnostic: AnalysisDiagnostic,
): ExternalTemplateAnalysisResult {
  return snapshotExternalTemplateResult({
    documentUri,
    status: 'failed',
    diagnostics: [diagnostic],
    classReferences: [],
  })
}

export async function analyzeExternalTemplates(
  analyses: readonly DocumentAnalysis[],
  relationships: readonly ProjectResourceRelationship[],
  { registry, provider }: ExternalTemplateAnalysisOptions,
): Promise<readonly ExternalTemplateAnalysis[]> {
  const available = new Map(analyses.map((analysis) => [analysis.document.uri, analysis]))

  const pending = relationships.flatMap(({ importerUri, resource, target }) => {
    if (resource.kind !== 'external-template' || target.kind !== 'resolved') {
      return []
    }

    const importer = available.get(importerUri)

    if (!importer || importer.kind !== 'framework' || importer.result.status === 'failed') {
      return []
    }

    const frameworkAdapterId = importer.adapterId
    const reference = resource.reference
    const targetUri = target.uri

    async function analyze(): Promise<ExternalTemplateAnalysis> {
      let adapterId: string | null = null

      function createResult(result: ExternalTemplateAnalysisResult): ExternalTemplateAnalysis {
        return Object.freeze({
          importerUri,
          reference,
          targetUri,
          adapterId,
          result,
        })
      }

      function fail(
        code: string,
        message: string,
        severity: AnalysisDiagnostic['severity'] = 'warning',
      ): ExternalTemplateAnalysis {
        return createResult(
          failedResult(targetUri, {
            code,
            severity,
            message,
            source: 'core',
            location: reference.location,
          }),
        )
      }

      try {
        const document = provider.get(targetUri)

        if (!document) {
          return fail(
            'core-external-template-unavailable',
            `External template is unavailable: ${reference.specifier}`,
          )
        }

        const adapter = registry.get(frameworkAdapterId)

        if (!adapter || adapter.kind !== 'framework' || !adapter.externalTemplates) {
          return fail(
            'core-external-template-unsupported',
            `Adapter ${frameworkAdapterId} does not support external template analysis`,
          )
        }

        adapterId = adapter.id

        const analyzer = adapter.externalTemplates

        if (
          !analyzer.supportedLanguageIds.includes(document.languageId) ||
          (reference.languageId !== undefined && reference.languageId !== document.languageId)
        ) {
          return fail(
            'core-unsupported-external-template-language',
            `Unsupported external template language: ${document.languageId}`,
          )
        }

        const result = await analyzer.analyze(document, reference)

        if (result.documentUri !== targetUri) {
          throw new Error(
            `Adapter returned findings for ${result.documentUri} instead of ${targetUri}`,
          )
        }

        return createResult(
          snapshotExternalTemplateResult({
            ...result,
            diagnostics: result.diagnostics.map((diagnostic) => ({
              ...diagnostic,
              location: diagnostic.location ?? reference.location,
            })),
          }),
        )
      } catch (error) {
        return fail(
          'core-external-template-analysis-failed',
          error instanceof Error ? error.message : String(error),
          'error',
        )
      }
    }

    return [analyze()]
  })

  return Object.freeze(await Promise.all(pending))
}
