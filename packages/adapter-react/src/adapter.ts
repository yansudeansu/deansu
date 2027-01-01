import type {
  AnalysisDiagnostic,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  SourceDocument,
} from '@deansu/contracts'
import { discoverComponents } from './component.js'
import { discoverMarkup } from './markup.js'
import { parseReactDocument } from './parser.js'
import { createReactSource } from './source.js'
import { discoverLocalModuleImports, discoverStyleImports } from '@deansu/adapter-utils'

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
 * Creates a framework adapter for React JSX and TSX source documents.
 */
export function createReactAdapter(): FrameworkAdapter {
  return {
    id: 'react',
    kind: 'framework',
    supportedLanguageIds: ['javascriptreact', 'typescriptreact'],
    analyze(document): FrameworkAnalysisResult {
      const parsed = parseReactDocument(document)

      if (!parsed.ast) {
        return failedResult(document, parsed.diagnostics)
      }

      try {
        const source = createReactSource(document)
        const components = discoverComponents(parsed.ast, source)
        const markup = discoverMarkup(parsed.ast, source, components.implementations)
        const externalStyleReferences = discoverStyleImports(parsed.ast, source)

        return {
          documentUri: document.uri,
          status: parsed.diagnostics.length === 0 ? 'complete' : 'partial',
          diagnostics: parsed.diagnostics,
          elements: markup.elements,
          classReferences: markup.classReferences,
          componentDeclarations: components.declarations,
          componentReferences: markup.componentReferences,
          inlineStyles: markup.inlineStyles,
          styleBlocks: [],
          externalStyleReferences,
          moduleImports: discoverLocalModuleImports(parsed.ast, source),
        }
      } catch (error) {
        return failedResult(document, [
          ...parsed.diagnostics,
          {
            code: 'react-analysis-failed',
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
            source: 'react',
          },
        ])
      }
    },
  }
}

export const reactAdapter = createReactAdapter()
