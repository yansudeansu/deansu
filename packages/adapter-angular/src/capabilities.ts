import type { ExternalTemplateAnalysisResult, FrameworkCapabilities } from '@deansu/contracts'
import { createAnalysisFailureDiagnostic } from './analysis-diagnostic.js'
import { analyzeAngularExternalTemplate } from './external-template-analysis.js'
import type { ExternalTemplateScopeStore } from './external-template-scope-evidence.js'
import { analyzeAngularStyleBoundaries } from './style-boundary.js'

/**
 * Creates the framework capabilities shared by Angular analysis entry points.
 */
export function createAngularCapabilities(
  scopeEvidence?: ExternalTemplateScopeStore,
): FrameworkCapabilities {
  return {
    analyzeStyleBoundaries: analyzeAngularStyleBoundaries,
    externalTemplates: {
      supportedLanguageIds: ['html'],
      analyze(document, reference, context): ExternalTemplateAnalysisResult {
        try {
          return context === undefined
            ? analyzeAngularExternalTemplate(document, reference)
            : analyzeAngularExternalTemplate(document, reference, context, scopeEvidence)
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
  }
}
