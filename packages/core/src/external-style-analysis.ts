import type {
  ExternalStyleReference,
  SourceDocument,
  StylingAdapter,
  StylingAnalysisResult,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import { snapshotStylingResult } from './analysis-snapshot.js'
import { createContextualStyleCache, type ContextualStyleCache } from './contextual-style-cache.js'
import type { DocumentAnalysis } from './document-analysis.js'
import type { ProjectResourceRelationship } from './project-resources.js'
import { projectStylingScopes } from './style-scope-projection.js'

export type ExternalStylingAdapterSelector = (
  importer: SourceDocument,
  reference: ExternalStyleReference,
  target: SourceDocument,
  frameworkAdapterId: string,
) => StylingAdapter | undefined

export interface ExternalStyleAnalysis {
  readonly importerUri: string
  readonly reference: ExternalStyleReference
  readonly targetUri: string
  readonly adapterId: string | null
  readonly result: StylingAnalysisResult
}

export interface ExternalStyleAnalysisOptions {
  readonly registry: AdapterRegistry
  readonly selectStylingAdapter?: ExternalStylingAdapterSelector
}

type FrameworkDocumentAnalysis = Extract<DocumentAnalysis, { readonly kind: 'framework' }>

type StylingDocumentAnalysis = Extract<DocumentAnalysis, { readonly kind: 'styling' }>

function failedResult(
  target: SourceDocument,
  reference: ExternalStyleReference,
  code: string,
  message: string,
  severity: 'warning' | 'error',
): StylingAnalysisResult {
  return snapshotStylingResult({
    documentUri: target.uri,
    status: 'failed',
    diagnostics: [
      {
        code,
        message,
        severity,
        source: 'core',
        location: reference.location,
      },
    ],
    rules: [],
    classDefinitions: [],
  })
}

/**
 * Analyzes resolved external stylesheets in their authored component
 * contexts without replacing standalone document findings.
 */
export async function analyzeExternalStyles(
  analyses: readonly DocumentAnalysis[],
  relationships: readonly ProjectResourceRelationship[],
  options: ExternalStyleAnalysisOptions,
  cache: ContextualStyleCache = createContextualStyleCache(),
): Promise<readonly ExternalStyleAnalysis[]> {
  const available = new Map(analyses.map((analysis) => [analysis.document.uri, analysis]))

  async function analyzeReference(
    importer: FrameworkDocumentAnalysis,
    reference: ExternalStyleReference,
    target: StylingDocumentAnalysis,
  ): Promise<ExternalStyleAnalysis> {
    let adapterId: string | null = null

    function complete(result: StylingAnalysisResult): ExternalStyleAnalysis {
      return Object.freeze({
        importerUri: importer.document.uri,
        reference,
        targetUri: target.document.uri,
        adapterId,
        result,
      })
    }

    try {
      const standaloneAdapter = options.registry.select(target.document.languageId, 'styling')

      const adapter =
        options.selectStylingAdapter?.(
          importer.document,
          reference,
          target.document,
          reference.frameworkId ?? importer.adapterId,
        ) ?? standaloneAdapter

      if (!adapter) {
        return complete(
          failedResult(
            target.document,
            reference,
            'core-unsupported-external-style-language',
            `No styling adapter supports external language: ${target.document.languageId}`,
            'warning',
          ),
        )
      }

      adapterId = adapter.id

      const authored =
        adapter === standaloneAdapter && target.adapterId === adapter.id
          ? target.result
          : await cache.analyze(target.document, adapter)

      const projected = projectStylingScopes(authored, reference.scopes)

      return complete(
        snapshotStylingResult({
          ...projected,
          diagnostics: projected.diagnostics.map((diagnostic) => ({
            ...diagnostic,
            location: diagnostic.location ?? reference.location,
          })),
        }),
      )
    } catch (error) {
      return complete(
        failedResult(
          target.document,
          reference,
          'core-external-style-analysis-failed',
          error instanceof Error ? error.message : String(error),
          'error',
        ),
      )
    }
  }

  const pending = relationships.flatMap((relationship) => {
    if (
      relationship.resource.kind !== 'external-style' ||
      relationship.target.kind !== 'resolved'
    ) {
      return []
    }

    const importer = available.get(relationship.importerUri)
    const target = available.get(relationship.target.uri)

    if (
      importer?.kind !== 'framework' ||
      target?.kind !== 'styling' ||
      importer.result.status === 'failed' ||
      target.result.status === 'failed'
    ) {
      return []
    }

    return [analyzeReference(importer, relationship.resource.reference, target)]
  })

  return Object.freeze(await Promise.all(pending))
}
