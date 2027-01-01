import type {
  AnalysisDiagnostic,
  ExternalTemplateAnalysisResult,
  ExternalTemplateAnalyzer,
  InlineStyleFinding,
  SourceDocument,
} from '@deansu/contracts'
import { normalizeElements } from './element.js'
import { parseVueTemplate } from './parser.js'
import { extractClassReferences } from './reference.js'
import { createVueSource } from './source.js'

function failedResult(
  document: SourceDocument,
  diagnostics: readonly AnalysisDiagnostic[],
): ExternalTemplateAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'failed',
    diagnostics,
    classReferences: [],
  }
}

export function createVueExternalTemplateAnalyzer(): ExternalTemplateAnalyzer {
  return {
    supportedLanguageIds: ['html'],
    analyze(document, reference): ExternalTemplateAnalysisResult {
      if (
        document.languageId !== 'html' ||
        (reference.languageId !== undefined && reference.languageId !== 'html')
      ) {
        return failedResult(document, [
          {
            code: 'vue-template-language-unsupported',
            severity: 'error',
            message: `Unsupported template language: ${reference.languageId ?? document.languageId}`,
            source: 'vue',
            location: reference.location,
          },
        ])
      }

      const parsed = parseVueTemplate(document)

      if (!parsed.root) {
        return failedResult(document, parsed.diagnostics)
      }

      try {
        const source = createVueSource(document)
        const inlineStyles: InlineStyleFinding[] = []
        const elements = normalizeElements(
          parsed.root.children,
          source,
          reference.component,
          false,
          false,
          false,
          false,
          inlineStyles,
        )
        const references = extractClassReferences(elements, source)
        const diagnostics = [...parsed.diagnostics, ...references.diagnostics]

        return {
          documentUri: document.uri,
          status: diagnostics.length === 0 ? 'complete' : 'partial',
          diagnostics,
          elements,
          inlineStyles,
          classReferences: references.classReferences.map((classReference) => ({
            ...classReference,
            component: reference.component,
          })),
        }
      } catch (error) {
        return failedResult(document, [
          ...parsed.diagnostics,
          {
            code: 'vue-analysis-failed',
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
            source: 'vue',
          },
        ])
      }
    },
  }
}
