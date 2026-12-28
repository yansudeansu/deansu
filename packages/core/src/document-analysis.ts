import type {
  AdapterAnalysisResult,
  AnalysisDiagnostic,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  SourceDocument,
  StylingAdapter,
  StylingAnalysisResult,
} from '@deansu/contracts'

import { snapshotFrameworkResult, snapshotStylingResult } from './analysis-snapshot.js'

export type DocumentAnalysisAdapter = FrameworkAdapter | StylingAdapter

interface DocumentAnalysisBase {
  readonly document: SourceDocument
  readonly adapterId: string
}

export type DocumentAnalysis =
  | (DocumentAnalysisBase & {
      readonly kind: 'styling'
      readonly result: StylingAnalysisResult
    })
  | (DocumentAnalysisBase & {
      readonly kind: 'framework'
      readonly result: FrameworkAnalysisResult
    })

function failedAnalysis(
  document: SourceDocument,
  adapter: DocumentAnalysisAdapter,
  diagnostic: AnalysisDiagnostic,
): DocumentAnalysis {
  const base = {
    documentUri: document.uri,
    status: 'failed' as const,
    diagnostics: [diagnostic],
  }

  if (adapter.kind === 'styling') {
    return Object.freeze({
      document,
      adapterId: adapter.id,
      kind: 'styling',
      result: snapshotStylingResult({
        ...base,
        rules: [],
        classDefinitions: [],
      }),
    })
  }

  return Object.freeze({
    document,
    adapterId: adapter.id,
    kind: 'framework',
    result: snapshotFrameworkResult({
      ...base,
      classReferences: [],
      styleBlocks: [],
    }),
  })
}

function validateDocumentUri(result: AdapterAnalysisResult, document: SourceDocument): void {
  if (result.documentUri !== document.uri) {
    throw new Error(
      `Adapter returned findings for ${result.documentUri} instead of ${document.uri}`,
    )
  }
}

/**
 * Executes an adapter against a source document snapshot.
 */
export function analyzeDocument(
  document: SourceDocument,
  adapter: StylingAdapter,
): Promise<Extract<DocumentAnalysis, { readonly kind: 'styling' }>>
export function analyzeDocument(
  document: SourceDocument,
  adapter: FrameworkAdapter,
): Promise<Extract<DocumentAnalysis, { readonly kind: 'framework' }>>
export function analyzeDocument(
  document: SourceDocument,
  adapter: DocumentAnalysisAdapter,
): Promise<DocumentAnalysis>
export async function analyzeDocument(
  document: SourceDocument,
  adapter: DocumentAnalysisAdapter,
): Promise<DocumentAnalysis> {
  if (!adapter.supportedLanguageIds.includes(document.languageId)) {
    return failedAnalysis(document, adapter, {
      code: 'core-unsupported-language',
      severity: 'error',
      message: `Adapter ${adapter.id} does not support language: ${document.languageId}`,
      source: 'core',
    })
  }

  try {
    if (adapter.kind === 'styling') {
      const result = await adapter.analyze(document)

      validateDocumentUri(result, document)

      return Object.freeze({
        document,
        adapterId: adapter.id,
        kind: 'styling',
        result: snapshotStylingResult(result),
      })
    }

    const result = await adapter.analyze(document)

    validateDocumentUri(result, document)

    return Object.freeze({
      document,
      adapterId: adapter.id,
      kind: 'framework',
      result: snapshotFrameworkResult(result),
    })
  } catch (error) {
    return failedAnalysis(document, adapter, {
      code: 'core-adapter-failed',
      documentUri: document.uri,
      severity: 'error',
      message: error instanceof Error ? error.message : String(error),
      source: 'core',
    })
  }
}
