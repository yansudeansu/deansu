import type {
  ExternalTemplateAnalysisResult,
  ExternalTemplateReference,
  SourceDocument,
} from '@deansu/contracts'
import { analyzeTemplate } from './template-analysis.js'
import { createExternalTemplateSource } from './template-source-mapping.js'

export function analyzeAngularExternalTemplate(
  document: SourceDocument,
  reference: ExternalTemplateReference,
): ExternalTemplateAnalysisResult {
  const languageId = document.languageId !== 'html' ? document.languageId : reference.languageId

  if (languageId !== undefined && languageId !== 'html') {
    return {
      documentUri: document.uri,
      status: 'failed',
      classReferences: [],
      diagnostics: [
        {
          code: 'angular-template-language-unsupported',
          severity: 'error',
          message: `Unsupported template language: ${languageId}`,
          source: 'angular',
          location: reference.location,
        },
      ],
    }
  }

  const source = createExternalTemplateSource(document)
  const analysis = analyzeTemplate(source, reference.component)

  return {
    documentUri: document.uri,
    status: analysis.status,
    classReferences: analysis.classReferences,
    ...(analysis.status !== 'failed'
      ? {
          elements: analysis.elements,
          componentReferences: analysis.componentReferences,
        }
      : {}),
    diagnostics: analysis.diagnostics,
  }
}
