import type {
  ExternalTemplateAnalysisResult,
  FrameworkAdapter,
  FrameworkAnalysisResult,
} from '@deansu/contracts'
import { createAnalysisFailureDiagnostic } from './analysis-diagnostic.js'
import { analyzeAngularDocument } from './document-analysis.js'
import { analyzeAngularExternalTemplate } from './external-template-analysis.js'
import { analyzeAngularStyleBoundaries } from './style-boundary.js'

/**
 * Creates a framework adapter for Angular component source documents.
 */
export function createAngularAdapter(): FrameworkAdapter {
  return {
    id: 'angular',
    kind: 'framework',
    analyzeStyleBoundaries: analyzeAngularStyleBoundaries,
    supportedLanguageIds: ['typescript'],
    externalTemplates: {
      supportedLanguageIds: ['html'],
      analyze(document, reference, context): ExternalTemplateAnalysisResult {
        try {
          return context === undefined
            ? analyzeAngularExternalTemplate(document, reference)
            : analyzeAngularExternalTemplate(document, reference, context)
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
