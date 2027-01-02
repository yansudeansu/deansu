import type {
  AnalysisDiagnostic,
  DocumentProvider,
  ExternalTemplateAnalysisResult,
  ExternalTemplateReference,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import { snapshotExternalTemplateResult } from './analysis-snapshot.js'
import type { DocumentAnalysis } from './document-analysis.js'
import { resolveFrameworkCapabilities } from './framework-capabilities.js'
import type { ProjectResourceRelationship } from './project-resources.js'

import { analyzeInlineStyles, type InlineStyleAnalysis } from './inline-style-analysis.js'

export interface ExternalTemplateAnalysis {
  readonly importerUri: string
  readonly reference: ExternalTemplateReference
  readonly targetUri: string
  readonly adapterId: string | null
  readonly result: ExternalTemplateAnalysisResult
  readonly inlineStyles?: readonly InlineStyleAnalysis[]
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
    const context = Object.freeze({ importer: importer.document })

    async function analyze(): Promise<ExternalTemplateAnalysis> {
      let adapterId: string | null = null

      function createResult(
        result: ExternalTemplateAnalysisResult,
        inlineStyles?: readonly InlineStyleAnalysis[],
      ): ExternalTemplateAnalysis {
        return Object.freeze({
          importerUri,
          reference,
          targetUri,
          adapterId,
          result,
          ...(inlineStyles ? { inlineStyles } : {}),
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

        const analyzer =
          adapter?.kind === 'framework'
            ? resolveFrameworkCapabilities(adapter, reference.frameworkId)?.externalTemplates
            : undefined

        if (!adapter || !analyzer) {
          return fail(
            'core-external-template-unsupported',
            `Adapter ${frameworkAdapterId} does not support external template analysis`,
          )
        }

        adapterId = adapter.id

        if (
          !analyzer.supportedLanguageIds.includes(document.languageId) ||
          (reference.languageId !== undefined && reference.languageId !== document.languageId)
        ) {
          return fail(
            'core-unsupported-external-template-language',
            `Unsupported external template language: ${document.languageId}`,
          )
        }

        const result = await analyzer.analyze(document, reference, context)

        if (result.documentUri !== targetUri) {
          throw new Error(
            `Adapter returned findings for ${result.documentUri} instead of ${targetUri}`,
          )
        }

        const snapshot = snapshotExternalTemplateResult(
          {
            ...result,
            diagnostics: result.diagnostics.map((diagnostic) => ({
              ...diagnostic,
              location: diagnostic.location ?? reference.location,
            })),
          },
          reference.frameworkId,
        )

        const inlineStyles =
          snapshot.status !== 'failed' && snapshot.inlineStyles
            ? await analyzeInlineStyles(document, snapshot.inlineStyles, registry)
            : undefined

        return createResult(snapshot, inlineStyles)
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
