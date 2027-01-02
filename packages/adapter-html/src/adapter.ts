import type {
  AnalysisDiagnostic,
  ApplicationEntryEvidence,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  SourceDocument,
} from '@deansu/contracts'

import { normalizeElements } from './element.js'
import { extractInlineStyles } from './inline-style.js'
import { extractExternalStyleReferences } from './external-style.js'
import { extractHtmlScriptReferences } from './script-reference.js'
import { parseHtmlDocument, type HtmlParseMode } from './parser.js'
import { extractClassReferences } from './reference.js'
import { createHtmlSourceReader } from './source.js'
import { extractStyleBlocks } from './style-block.js'
import { extractDocumentBaseResolutionLimitation } from './stylesheet-resolution.js'

export interface HtmlAdapterOptions {
  readonly mode?: HtmlParseMode
}

function failedResult(
  document: SourceDocument,
  diagnostics: readonly AnalysisDiagnostic[],
): FrameworkAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'failed',
    diagnostics,
    classReferences: [],
    styleBlocks: [],
  }
}

/**
 * Creates an HTML adapter for complete documents or markup fragments.
 */
export function createHtmlAdapter({
  mode = 'document',
}: HtmlAdapterOptions = {}): FrameworkAdapter {
  return {
    id: 'html',
    kind: 'framework',
    supportedLanguageIds: ['html'],
    analyze(document): FrameworkAnalysisResult {
      if (document.languageId !== 'html') {
        return failedResult(document, [
          {
            code: 'html-unsupported-language',
            severity: 'error',
            message: `Unsupported language: ${document.languageId}`,
            source: 'html',
          },
        ])
      }

      const parsed = parseHtmlDocument(document, mode)

      if (!parsed.root) {
        return failedResult(document, parsed.diagnostics)
      }

      try {
        const source = createHtmlSourceReader(document)
        const elements = normalizeElements(parsed.root, source)
        const applicationEntries: ApplicationEntryEvidence[] = []

        if (mode === 'document') {
          for (const element of elements) {
            if (
              element.tagName !== 'html' ||
              element.origin !== 'authored' ||
              element.startTagLocation === undefined
            ) {
              continue
            }

            const location = element.startTagLocation

            applicationEntries.push({
              kind: 'document',
              location,
              evidence: {
                kind: 'source',
                reason: 'Authored standalone HTML document element',
                locations: [location],
              },
            })
          }
        }
        const references = extractClassReferences(elements, source)
        const inline = extractInlineStyles(elements, source)
        const documentResolutionLimitation = extractDocumentBaseResolutionLimitation(elements)

        const styleBlocks = extractStyleBlocks(elements, source, documentResolutionLimitation)
        const externalStyles = extractExternalStyleReferences(
          elements,
          source,
          documentResolutionLimitation,
        )
        const scripts =
          mode === 'document'
            ? extractHtmlScriptReferences(elements, source, documentResolutionLimitation)
            : { htmlScriptReferences: [], diagnostics: [] }

        const diagnostics = [
          ...parsed.diagnostics,
          ...scripts.diagnostics,
          ...references.diagnostics,
          ...inline.diagnostics,
          ...externalStyles.diagnostics,
        ]

        return {
          documentUri: document.uri,
          status: diagnostics.length === 0 ? 'complete' : 'partial',
          diagnostics,
          elements,
          applicationEntries,
          htmlScriptReferences: scripts.htmlScriptReferences,
          classReferences: references.classReferences,
          inlineStyles: inline.inlineStyles,
          styleBlocks,
          externalStyleReferences: externalStyles.externalStyleReferences,
        }
      } catch (error) {
        return failedResult(document, [
          ...parsed.diagnostics,
          {
            code: 'html-analysis-failed',
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
            source: 'html',
          },
        ])
      }
    },
  }
}

export const htmlAdapter = createHtmlAdapter()
