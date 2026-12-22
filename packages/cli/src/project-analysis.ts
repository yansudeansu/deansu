import type { AnalysisStatus } from '@deansu/contracts'
import {
  analyzeCustomPropertyDependencies,
  createDocumentAnalysisIndex,
  detectPotentialStyleConflicts,
  type DocumentAnalysisIndex,
} from '@deansu/core'

import { selectAnalysisAdapter } from './adapters.js'
import {
  discoverProject,
  type ProjectDiscoveryOptions,
  type ProjectDiscoveryResult,
} from './discovery.js'
import {
  summarizeProjectAnalysis,
  type ProjectAnalysisDiagnostic,
  type ProjectAnalysisFindings,
  type ProjectAnalysisResult,
  type ProjectDocumentAnalysis,
} from './project-analysis-result.js'

function collectFindings(index: DocumentAnalysisIndex): ProjectAnalysisFindings {
  const classDocuments = index.classIndex.list()
  const customPropertyDocuments = index.customPropertyIndex.list()
  const classReferences = classDocuments.flatMap(({ classReferences }) => classReferences)
  const styleRules = index.listStyleRules()

  return {
    styleRules,

    embeddedStyleBlocks: index
      .list()
      .flatMap((analysis) =>
        analysis.kind === 'framework' && analysis.result.status !== 'failed'
          ? analysis.result.styleBlocks
          : [],
      ),

    classes: {
      definitions: classDocuments.flatMap(({ classDefinitions }) => classDefinitions),
      references: classReferences,
      relationships: classReferences.flatMap((reference) =>
        index.classIndex.findRelationshipsForReference(reference),
      ),
    },

    customProperties: {
      definitions: customPropertyDocuments.flatMap(({ definitions }) => definitions),
      references: customPropertyDocuments.flatMap(({ references }) => references),
      ...analyzeCustomPropertyDependencies(index.customPropertyIndex),
    },

    potentialStyleConflicts: detectPotentialStyleConflicts(styleRules),
  }
}

function getProjectStatus(
  discovery: ProjectDiscoveryResult,
  documents: readonly ProjectDocumentAnalysis[],
): AnalysisStatus {
  if (
    discovery.diagnostics.some(({ severity }) => severity === 'error') ||
    (documents.length > 0 && documents.every(({ status }) => status === 'failed'))
  ) {
    return 'failed'
  }

  if (discovery.diagnostics.length > 0 || documents.some(({ status }) => status !== 'complete')) {
    return 'partial'
  }

  return 'complete'
}

export async function analyzeDiscoveredProject(
  discovery: ProjectDiscoveryResult,
  index: DocumentAnalysisIndex = createDocumentAnalysisIndex(),
): Promise<ProjectAnalysisResult> {
  index.list().forEach(({ document }) => {
    index.remove(document.uri)
  })

  const documents: ProjectDocumentAnalysis[] = []
  const diagnostics: ProjectAnalysisDiagnostic[] = [...discovery.diagnostics]

  for (const document of discovery.documents) {
    const adapter = selectAnalysisAdapter(document.languageId)

    if (!adapter) {
      documents.push({
        uri: document.uri,
        languageId: document.languageId,
        adapterId: null,
        kind: null,
        status: 'failed',
      })

      diagnostics.push({
        uri: document.uri,
        code: 'cli-unsupported-language',
        message: `No analysis adapter for language: ${document.languageId}`,
        severity: 'error',
        source: 'cli',
      })

      continue
    }

    const update = await index.update(document, adapter)

    if (update.kind === 'superseded') {
      throw new Error('Project analysis was superseded')
    }

    const { analysis } = update

    documents.push({
      uri: document.uri,
      languageId: document.languageId,
      adapterId: analysis.adapterId,
      kind: analysis.kind,
      status: analysis.result.status,
    })

    diagnostics.push(
      ...analysis.result.diagnostics.map((diagnostic) => ({
        ...diagnostic,
        uri: document.uri,
      })),
    )
  }

  const findings = collectFindings(index)

  return {
    schemaVersion: 1,
    rootUri: discovery.rootUri,
    status: getProjectStatus(discovery, documents),
    documents,
    diagnostics,
    findings,
    summary: summarizeProjectAnalysis(documents, diagnostics, findings),
  }
}

export async function analyzeProject(
  directory: string,
  index: DocumentAnalysisIndex = createDocumentAnalysisIndex(),
  options: ProjectDiscoveryOptions = {},
): Promise<ProjectAnalysisResult> {
  const discovery = await discoverProject(directory, options)

  return analyzeDiscoveredProject(discovery, index)
}
