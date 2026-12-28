import type { AnalysisStatus } from '@deansu/contracts'
import { createProjectAnalyzer, createSourceDocumentIndex } from '@deansu/core'
import {
  createFilesystemResourceAcquisition,
  createFilesystemResourceResolver,
  type FilesystemResourceAcquisition,
} from '@deansu/node'
import { toCliDiscoveryDiagnostic } from './discovery-diagnostic.js'
import { getSourceLanguageId } from './source-language.js'

import { adapterRegistry, selectContextualStylingAdapter } from './adapters.js'
import {
  discoverProject,
  type ProjectDiscoveryOptions,
  type ProjectDiscoveryResult,
} from './discovery.js'
import {
  summarizeProjectAnalysis,
  type ProjectAnalysisDiagnostic,
  type ProjectAnalysisResult,
  type ProjectDocumentAnalysis,
} from './project-analysis-result.js'

export async function analyzeDiscoveredProject(
  discovery: ProjectDiscoveryResult,
  acquisition?: FilesystemResourceAcquisition,
): Promise<ProjectAnalysisResult> {
  const provider = createSourceDocumentIndex()

  for (const document of discovery.documents) {
    provider.register(document)
  }

  const analyzer = createProjectAnalyzer({
    ...(acquisition ? { acquireResource: acquisition.acquireResource } : {}),
    registry: adapterRegistry,
    provider: {
      get: provider.get,
      list: provider.list,
      isExcluded: discovery.isExcluded,
    },
    resolveSpecifier: createFilesystemResourceResolver(discovery.rootUri),
    selectEmbeddedStylingAdapter(_document, block, frameworkAdapterId) {
      return selectContextualStylingAdapter(block.languageId, frameworkAdapterId)
    },
    selectExternalStylingAdapter(_importer, _reference, target, frameworkAdapterId) {
      return selectContextualStylingAdapter(target.languageId, frameworkAdapterId)
    },
    selectImportedStylingAdapter(_origin, _importChain, target, frameworkAdapterId) {
      return selectContextualStylingAdapter(target.languageId, frameworkAdapterId)
    },
  })

  const update = await analyzer.analyze()

  if (update.kind === 'superseded') {
    throw new Error('Project analysis was superseded')
  }

  const result = update.result

  const analyses = new Map(result.documents.map((analysis) => [analysis.document.uri, analysis]))

  const effectiveUris = new Set(result.effectiveDocuments.map(({ document }) => document.uri))

  const templatesByUri = new Map<string, ProjectDocumentAnalysis['contextualTemplates'][number][]>()

  for (const template of result.externalTemplates) {
    const interpretations = templatesByUri.get(template.targetUri) ?? []

    interpretations.push({
      adapterId: template.adapterId,
      importerUri: template.importerUri,
      reference: template.reference,
      status: template.result.status,
    })

    templatesByUri.set(template.targetUri, interpretations)
  }

  const documents: ProjectDocumentAnalysis[] = result.sourceDocuments.map((document) => {
    const analysis = analyses.get(document.uri)
    const effective = effectiveUris.has(document.uri)
    const contextualTemplates = templatesByUri.get(document.uri) ?? []

    const statuses: AnalysisStatus[] = contextualTemplates.map(({ status }) => status)

    if (analysis && effective) {
      statuses.push(analysis.result.status)
    }

    const status: AnalysisStatus =
      statuses.length === 0 || statuses.every((status) => status === 'failed')
        ? 'failed'
        : statuses.every((status) => status === 'complete')
          ? 'complete'
          : 'partial'

    return {
      uri: document.uri,
      languageId: document.languageId,
      ...(document.provenance ? { provenance: document.provenance } : {}),
      status,
      standalone: analysis
        ? {
            adapterId: analysis.adapterId,
            kind: analysis.kind,
            status: analysis.result.status,
            effective,
          }
        : null,
      contextualTemplates,
    }
  })

  const diagnostics: ProjectAnalysisDiagnostic[] = [
    ...discovery.diagnostics,
    ...(acquisition?.diagnostics.map(toCliDiscoveryDiagnostic) ?? []),
    ...result.diagnostics.map((diagnostic) => ({
      ...diagnostic,
      uri: diagnostic.location?.uri ?? diagnostic.documentUri ?? discovery.rootUri,
    })),
  ]

  const status = discovery.diagnostics.some(({ severity }) => severity === 'error')
    ? 'failed'
    : (discovery.diagnostics.length > 0 || (acquisition?.diagnostics.length ?? 0) > 0) &&
        result.status === 'complete'
      ? 'partial'
      : result.status

  return {
    schemaVersion: 2,
    rootUri: discovery.rootUri,
    status,
    documents,
    diagnostics,
    findings: result.findings,
    contextualFindings: result.contextualFindings,
    componentStyleBoundaries: result.componentStyleBoundaries,
    resourceRelationships: result.resourceRelationships,
    summary: summarizeProjectAnalysis(documents, diagnostics, result.findings),
  }
}

export async function analyzeProject(
  directory: string,
  options: ProjectDiscoveryOptions = {},
): Promise<ProjectAnalysisResult> {
  const discovery = await discoverProject(directory, options)

  const acquisition = await createFilesystemResourceAcquisition({
    discovery,
    selectLanguageId: getSourceLanguageId,
  })

  return analyzeDiscoveredProject(discovery, acquisition)
}
