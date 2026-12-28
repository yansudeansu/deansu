import type {
  AnalysisDiagnostic,
  AnalysisStatus,
  DocumentProvider,
  SourceDocument,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import type { AnalysisFindings } from './analysis-findings.js'
import { snapshotDiagnostic } from './analysis-snapshot.js'
import {
  collectComponentStyleBoundaries,
  type ComponentStyleBoundaryAnalysis,
} from './component-style-boundaries.js'
import { createContextualStyleCache } from './contextual-style-cache.js'
import type { DocumentAnalysis } from './document-analysis.js'
import { createDocumentAnalysisIndex } from './document-analysis-index.js'
import type {
  EmbeddedStyleAnalysis,
  EmbeddedStylingAdapterSelector,
} from './embedded-style-analysis.js'
import {
  analyzeExternalStyles,
  type ExternalStyleAnalysis,
  type ExternalStylingAdapterSelector,
} from './external-style-analysis.js'
import {
  analyzeExternalTemplates,
  type ExternalTemplateAnalysis,
} from './external-template-analysis.js'
import {
  analyzeImportedStyles,
  type ImportedStyleAnalysis,
  type ImportedStylingAdapterSelector,
} from './imported-style-analysis.js'
import { collectProjectFindings } from './project-findings.js'
import {
  selectProjectInterpretation,
  selectProjectResourceRelationships,
} from './project-interpretation.js'
import {
  collectProjectResourceDiagnostics,
  discoverProjectResourceRelationships,
  type ProjectResourceRelationship,
} from './project-resources.js'
import type { ResourceSpecifierResolver } from './resource-resolution.js'
import { createSourceLocationResolver } from './source.js'
import { createSourceDocumentIndex } from './source-document-index.js'

export interface ProjectAnalyzerOptions {
  readonly registry: AdapterRegistry
  readonly provider: DocumentProvider
  readonly resolveSpecifier?: ResourceSpecifierResolver
  readonly selectEmbeddedStylingAdapter?: EmbeddedStylingAdapterSelector
  readonly selectExternalStylingAdapter?: ExternalStylingAdapterSelector
  readonly selectImportedStylingAdapter?: ImportedStylingAdapterSelector
}

export interface ProjectAnalysisResult {
  readonly status: AnalysisStatus
  /** Standalone document analyses. */
  readonly documents: readonly DocumentAnalysis[]

  /** Standalone analyses participating in the effective project interpretation. */
  readonly effectiveDocuments: readonly DocumentAnalysis[]
  readonly embeddedStyles: readonly EmbeddedStyleAnalysis[]

  /** Embedded styles participating in effective project interpretations. */
  readonly effectiveEmbeddedStyles: readonly EmbeddedStyleAnalysis[]
  readonly externalStyles: readonly ExternalStyleAnalysis[]
  readonly externalTemplates: readonly ExternalTemplateAnalysis[]
  readonly importedStyles: readonly ImportedStyleAnalysis[]
  readonly unsupportedDocuments: readonly SourceDocument[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
  /**
   * Source-level findings from effective document interpretations.
   */
  readonly findings: AnalysisFindings

  /**
   * Findings including contextual external and imported stylesheet
   * interpretations. Relationships remain conservative and do not
   * establish runtime scope applicability.
   */
  readonly contextualFindings: AnalysisFindings

  /** Framework boundary evidence associated with contextual stylesheets. */
  readonly componentStyleBoundaries: readonly ComponentStyleBoundaryAnalysis[]
  readonly resourceRelationships: readonly ProjectResourceRelationship[]
}

export type ProjectAnalysisUpdate =
  | {
      readonly kind: 'updated'
      readonly result: ProjectAnalysisResult
    }
  | {
      readonly kind: 'superseded'
    }

export interface ProjectAnalyzer {
  readonly analyze: () => Promise<ProjectAnalysisUpdate>
}

function getProjectStatus(
  documents: readonly DocumentAnalysis[],
  embeddedStyles: readonly EmbeddedStyleAnalysis[],
  externalStyles: readonly ExternalStyleAnalysis[],
  externalTemplates: readonly ExternalTemplateAnalysis[],
  importedStyles: readonly ImportedStyleAnalysis[],
  unsupportedDocuments: readonly SourceDocument[],
): AnalysisStatus {
  const statuses = [
    ...documents.map(({ result }) => result.status),
    ...embeddedStyles.map(({ result }) => result.status),
    ...externalStyles.map(({ result }) => result.status),
    ...externalTemplates.map(({ result }) => result.status),
    ...importedStyles.map(({ result }) => result.status),
    ...unsupportedDocuments.map(() => 'failed' as const),
  ]

  if (statuses.length === 0) {
    return 'complete'
  }

  if (statuses.every((status) => status === 'failed')) {
    return 'failed'
  }

  return statuses.every((status) => status === 'complete') ? 'complete' : 'partial'
}

/**
 * Coordinates static analysis of documents supplied by a consumer.
 *
 * The analyzer retains its document index between runs and never
 * acquires resources or executes application code.
 */
export function createProjectAnalyzer({
  registry,
  provider,
  resolveSpecifier = () => undefined,
  selectEmbeddedStylingAdapter,
  selectExternalStylingAdapter,
  selectImportedStylingAdapter,
}: ProjectAnalyzerOptions): ProjectAnalyzer {
  const index = createDocumentAnalysisIndex({
    embeddedStyles: {
      registry,
      ...(selectEmbeddedStylingAdapter
        ? { selectStylingAdapter: selectEmbeddedStylingAdapter }
        : {}),
    },
  })

  let revision = 0
  let trackedUris = new Set<string>()

  return Object.freeze({
    async analyze(): Promise<ProjectAnalysisUpdate> {
      const documents = provider.list().map((document) =>
        Object.freeze({
          uri: document.uri,
          languageId: document.languageId,
          content: document.content,
        }),
      )

      const currentUris = new Set<string>()

      for (const document of documents) {
        if (currentUris.has(document.uri)) {
          throw new Error(`Duplicate project document URI: ${document.uri}`)
        }

        currentUris.add(document.uri)
      }

      const standaloneUnsupportedDocuments: SourceDocument[] = []

      const selections = documents.map((document) => ({
        document,
        adapter: registry.select(document.languageId),
      }))

      revision += 1
      const currentRevision = revision
      const snapshotIndex = createSourceDocumentIndex()

      for (const document of documents) {
        snapshotIndex.register(document)
      }

      const snapshotProvider: DocumentProvider = {
        get: snapshotIndex.get,
        list: snapshotIndex.list,
        ...(provider.isExcluded ? { isExcluded: provider.isExcluded } : {}),
      }

      for (const uri of trackedUris) {
        if (!currentUris.has(uri)) {
          index.remove(uri)
        }
      }

      trackedUris = currentUris

      const updates = await Promise.all(
        selections.map(async ({ document, adapter }) => {
          if (!adapter) {
            index.remove(document.uri)
            standaloneUnsupportedDocuments.push(document)

            return undefined
          }

          return index.update(document, adapter)
        }),
      )

      if (currentRevision !== revision || updates.some((update) => update?.kind === 'superseded')) {
        return { kind: 'superseded' }
      }

      const analyses = Object.freeze(
        updates.flatMap((update) =>
          update && update.kind !== 'superseded' ? [update.analysis] : [],
        ),
      )

      const embeddedStyles = Object.freeze(
        analyses.flatMap(({ document }) => index.listEmbeddedStyles(document.uri)),
      )

      const discoveredRelationships = discoverProjectResourceRelationships(
        analyses,
        embeddedStyles,
        snapshotProvider,
        resolveSpecifier,
        registry,
      )

      const externalTemplates = await analyzeExternalTemplates(analyses, discoveredRelationships, {
        registry,
        provider: snapshotProvider,
      })

      if (currentRevision !== revision) {
        return { kind: 'superseded' }
      }

      const interpretation = selectProjectInterpretation(analyses, externalTemplates)

      const effectiveUris = new Set(interpretation.documents.map(({ document }) => document.uri))

      const effectiveEmbeddedStyles = Object.freeze(
        embeddedStyles.filter(({ block }) => effectiveUris.has(block.location.uri)),
      )

      const resourceRelationships = selectProjectResourceRelationships(
        interpretation,
        discoveredRelationships,
      )

      const resourceDiagnostics = collectProjectResourceDiagnostics(resourceRelationships)

      const contextualCache = createContextualStyleCache()

      const externalStyles = await analyzeExternalStyles(
        interpretation.documents,
        resourceRelationships,
        {
          registry,
          ...(selectExternalStylingAdapter
            ? { selectStylingAdapter: selectExternalStylingAdapter }
            : {}),
        },
        contextualCache,
      )

      if (currentRevision !== revision) {
        return { kind: 'superseded' }
      }

      const imported = await analyzeImportedStyles(
        interpretation.documents,
        effectiveEmbeddedStyles,
        externalStyles,
        {
          registry,
          provider: snapshotProvider,
          resolveSpecifier,
          ...(selectImportedStylingAdapter
            ? { selectStylingAdapter: selectImportedStylingAdapter }
            : {}),
        },
        contextualCache,
      )

      if (currentRevision !== revision) {
        return { kind: 'superseded' }
      }

      const unsupportedDocuments = standaloneUnsupportedDocuments.filter(
        ({ uri }) => !interpretation.contextualTemplateUris.has(uri),
      )

      const diagnostics: AnalysisDiagnostic[] = unsupportedDocuments.map((document) => ({
        code: 'core-unsupported-project-language',
        severity: 'warning',
        message: `No analysis adapter supports language: ${document.languageId}`,
        source: 'core',
        location: createSourceLocationResolver(document)(0, 0),
      }))

      const status = getProjectStatus(
        interpretation.documents,
        effectiveEmbeddedStyles,
        externalStyles,
        externalTemplates,
        imported.styles,
        unsupportedDocuments,
      )

      const result: ProjectAnalysisResult = Object.freeze({
        status:
          status === 'complete' &&
          (resourceDiagnostics.length > 0 || imported.diagnostics.length > 0)
            ? 'partial'
            : status,
        documents: analyses,
        effectiveDocuments: interpretation.documents,
        embeddedStyles,
        effectiveEmbeddedStyles: Object.freeze(effectiveEmbeddedStyles),
        externalStyles,
        externalTemplates,
        importedStyles: imported.styles,
        unsupportedDocuments: Object.freeze(unsupportedDocuments),
        diagnostics: Object.freeze(
          [
            ...diagnostics,
            ...resourceDiagnostics,
            ...interpretation.documents.flatMap(({ document, result }) =>
              result.diagnostics.map((diagnostic) =>
                diagnostic.location || diagnostic.documentUri
                  ? diagnostic
                  : { ...diagnostic, documentUri: document.uri },
              ),
            ),
            ...effectiveEmbeddedStyles.flatMap(({ result }) => result.diagnostics),
            ...externalStyles.flatMap(({ result }) => result.diagnostics),
            ...externalTemplates.flatMap(({ result }) => result.diagnostics),
            ...imported.diagnostics,
            ...imported.styles.flatMap(({ result }) => result.diagnostics),
          ].map((diagnostic) => snapshotDiagnostic(diagnostic)),
        ),
        findings: collectProjectFindings(
          interpretation.documents,
          effectiveEmbeddedStyles,
          externalTemplates,
        ),
        contextualFindings: collectProjectFindings(
          interpretation.documents,
          effectiveEmbeddedStyles,
          externalTemplates,
          [
            ...externalStyles.map(({ result }) => result),
            ...imported.styles.map(({ result }) => result),
          ],
        ),
        componentStyleBoundaries: Object.freeze(
          collectComponentStyleBoundaries(
            interpretation.documents,
            effectiveEmbeddedStyles,
            externalStyles,
            imported.styles,
            registry,
          ),
        ),
        resourceRelationships,
      })

      return {
        kind: 'updated',
        result,
      }
    },
  })
}
