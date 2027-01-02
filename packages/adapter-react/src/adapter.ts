import type {
  AnalysisDiagnostic,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  SourceDocument,
} from '@deansu/contracts'
import { discoverComponents } from './component.js'
import { discoverReactBootstrap } from './bootstrap.js'
import { discoverMarkup } from './markup.js'
import type { ScriptImportEvidence, ScriptParseResult } from '@deansu/script-analysis'
import { parseReactDocument } from './parser.js'
import { createReactSource } from './source.js'
import { discoverScriptImportEvidence } from '@deansu/script-analysis'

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

export function interpretReactDocument(
  document: SourceDocument,
  parsed: ScriptParseResult,
  importEvidence?: ScriptImportEvidence,
  includeSharedImports = true,
): FrameworkAnalysisResult {
  if (!parsed.ast) {
    return failedResult(document, parsed.diagnostics)
  }

  try {
    const source = createReactSource(document)
    const diagnostics = [...parsed.diagnostics]
    const applicationEntries = discoverReactBootstrap(parsed, source, diagnostics)
    const components = discoverComponents(parsed.ast, source)
    const markup = discoverMarkup(parsed.ast, source, components.implementations)
    const imports = includeSharedImports
      ? (importEvidence ?? discoverScriptImportEvidence(parsed.ast, source))
      : undefined

    return {
      documentUri: document.uri,
      status: diagnostics.length === 0 ? 'complete' : 'partial',
      diagnostics,
      ...(applicationEntries !== undefined &&
      (!includeSharedImports || applicationEntries.length > 0)
        ? { applicationEntries }
        : {}),
      elements: markup.elements,
      classReferences: markup.classReferences,
      componentDeclarations: components.declarations,
      componentReferences: markup.componentReferences,
      inlineStyles: markup.inlineStyles,
      styleBlocks: [],
      externalStyleReferences: imports?.externalStyleReferences ?? [],
      ...(imports ? { moduleImports: imports.moduleImports } : {}),
      ...(imports?.unresolvedDynamicImports !== undefined
        ? { unresolvedDynamicImports: imports.unresolvedDynamicImports }
        : {}),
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
      return interpretReactDocument(document, parseReactDocument(document))
    },
  }
}

export const reactAdapter = createReactAdapter()
