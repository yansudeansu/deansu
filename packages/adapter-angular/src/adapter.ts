import { createAngularCapabilities } from './capabilities.js'
import type { FrameworkAdapter, FrameworkAnalysisResult } from '@deansu/contracts'
import { createAnalysisFailureDiagnostic } from './analysis-diagnostic.js'
import { analyzeAngularDocument } from './document-analysis.js'

/**
 * Creates a framework adapter for Angular component source documents.
 */
export function createAngularAdapter(): FrameworkAdapter {
  return {
    id: 'angular',
    kind: 'framework',
    ...createAngularCapabilities(),
    supportedLanguageIds: ['typescript'],
    analyze(document): FrameworkAnalysisResult {
      try {
        return analyzeAngularDocument(document)
      } catch (error) {
        return {
          documentUri: document.uri,
          status: 'failed',
          classReferences: [],
          styleBlocks: [],
          diagnostics: [createAnalysisFailureDiagnostic(error)],
        }
      }
    },
  }
}

export const angularAdapter = createAngularAdapter()
