import type {
  ExternalTemplateAnalysisResult,
  FrameworkAdapter,
  FrameworkAnalysisResult,
} from '@deansu/contracts'
import { createAnalysisFailureDiagnostic } from './analysis-diagnostic.js'
import { analyzeAngularDocument } from './document-analysis.js'
import { analyzeAngularExternalTemplate } from './external-template-analysis.js'

/**
 * Creates a framework adapter for Angular component source documents.
 */
export function createAngularAdapter(): FrameworkAdapter {
  return {
    id: 'angular',
    kind: 'framework',
    supportedLanguageIds: ['typescript'],
    externalTemplates: {
      supportedLanguageIds: ['html'],
      analyze(document, reference): ExternalTemplateAnalysisResult {
        try {
          return analyzeAngularExternalTemplate(document, reference)
        } catch (error) {
          return {
            documentUri: document.uri,
            status: 'failed',
            classReferences: [],
            diagnostics: [createAnalysisFailureDiagnostic(error)],
          }
        }
      },
    },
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
