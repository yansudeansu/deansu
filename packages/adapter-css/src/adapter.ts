import type {
  AnalysisDiagnostic,
  SourceDocument,
  StylingAdapter,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { extractCustomProperties } from './custom-property.js'
import { discoverCustomPropertyRegistrations } from './custom-property-registration.js'
import { parseCssDeclarationList } from './declaration-list.js'
import { parseCssDocument } from './parser.js'
import { createCssParser } from './selector-grammar.js'
import { createCssSourceReader } from './source.js'
import { discoverStylesheetImports } from './stylesheet-import.js'
import { normalizeStylesheet } from './stylesheet.js'

function failedResult(
  document: SourceDocument,
  diagnostics: readonly AnalysisDiagnostic[],
): StylingAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'failed',
    diagnostics,
    rules: [],
    classDefinitions: [],
  }
}

export interface CssAdapterOptions {
  readonly includeSelectorPatterns?: boolean

  /**
   * Additional functional pseudo-selectors whose arguments
   * should be parsed as selector lists.
   *
   * Existing CSS grammar handlers are preserved.
   * This does not establish supported selector semantics.
   */
  readonly selectorArgumentPseudos?: readonly string[]
}

export function createCssAdapter({
  includeSelectorPatterns = false,
  selectorArgumentPseudos = [],
}: CssAdapterOptions = {}): StylingAdapter {
  const parseStylesheet = createCssParser(selectorArgumentPseudos)

  return {
    id: 'css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyzeDeclarationList(document) {
      return document.languageId === 'css'
        ? parseCssDeclarationList(document)
        : { declarations: [], complete: false }
    },

    analyze(document): StylingAnalysisResult {
      if (document.languageId !== 'css') {
        return failedResult(document, [
          {
            code: 'css-unsupported-language',
            severity: 'error',
            message: `Unsupported language: ${document.languageId}`,
            source: 'css',
          },
        ])
      }

      const parsed = parseCssDocument(document, parseStylesheet)

      if (!parsed.stylesheet) {
        return failedResult(document, parsed.diagnostics)
      }

      try {
        const source = createCssSourceReader(document)
        const normalized = normalizeStylesheet(parsed.stylesheet, source, includeSelectorPatterns)
        const diagnostics = [...parsed.diagnostics, ...normalized.diagnostics]

        return {
          documentUri: document.uri,
          status: diagnostics.length === 0 ? 'complete' : 'partial',
          diagnostics,
          rules: normalized.rules,
          classDefinitions: normalized.classDefinitions,
          imports: discoverStylesheetImports(parsed.stylesheet, document, source),
          customProperties: extractCustomProperties(normalized.rules, source),
          customPropertyRegistrations: discoverCustomPropertyRegistrations(
            parsed.stylesheet,
            document,
            source,
            diagnostics,
          ),
        }
      } catch (error) {
        return failedResult(document, [
          ...parsed.diagnostics,
          {
            code: 'css-normalization-failed',
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
            source: 'css',
          },
        ])
      }
    },
  }
}

export const cssAdapter = createCssAdapter()
