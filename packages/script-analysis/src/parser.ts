import { createSourceLocationResolver } from '@deansu/contracts'
import { parse } from '@babel/parser'
import type { File, ParserOptions } from '@babel/parser'
import type { AnalysisDiagnostic, SourceDocument, SourceLocation } from '@deansu/contracts'

export interface ScriptParseResult {
  readonly ast?: File
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export interface ScriptParseOptions {
  readonly diagnosticSource?: string
  readonly supportedLanguageIds?: readonly SourceDocument['languageId'][]
  readonly legacyDecorators?: boolean
  readonly location?: (start: number, end: number) => SourceLocation
}

const scriptLanguageIds = [
  'javascript',
  'typescript',
  'javascriptreact',
  'typescriptreact',
] as const

function createParseDiagnostic(
  error: unknown,
  document: SourceDocument,
  options: ScriptParseOptions,
  suffix: 'parse-error' | 'parse-failed',
): AnalysisDiagnostic {
  const source = options.diagnosticSource ?? 'script'
  const diagnostic: AnalysisDiagnostic = {
    code: `${source}-${suffix}`,
    severity: 'error',
    message: error instanceof Error ? error.message : String(error),
    source,
  }

  if (
    !(error instanceof Error) ||
    !('pos' in error) ||
    typeof error.pos !== 'number' ||
    !Number.isInteger(error.pos) ||
    error.pos < 0 ||
    error.pos > document.content.length
  ) {
    return diagnostic
  }

  return {
    ...diagnostic,
    location: (options.location ?? createSourceLocationResolver(document))(error.pos, error.pos),
  }
}

/**
 * Parses authored script syntax without executing application code.
 */
export function parseScriptDocument(
  document: SourceDocument,
  options: ScriptParseOptions = {},
): ScriptParseResult {
  const source = options.diagnosticSource ?? 'script'
  const supportedLanguageIds: readonly SourceDocument['languageId'][] =
    options.supportedLanguageIds ?? scriptLanguageIds

  if (
    !supportedLanguageIds.includes(document.languageId) ||
    !scriptLanguageIds.some((languageId) => languageId === document.languageId)
  ) {
    return {
      diagnostics: [
        {
          code: `${source}-unsupported-language`,
          severity: 'error',
          message: `Unsupported language: ${document.languageId}`,
          source,
        },
      ],
    }
  }

  const typescript =
    document.languageId === 'typescript' || document.languageId === 'typescriptreact'
  const jsx = document.languageId === 'javascriptreact' || document.languageId === 'typescriptreact'

  const plugins: NonNullable<ParserOptions['plugins']> = []

  if (typescript && (options.legacyDecorators ?? true)) {
    plugins.push('decorators-legacy')
  }

  if (jsx) {
    plugins.push('jsx')
  }

  if (typescript) {
    plugins.push('typescript')
  }

  try {
    const ast = parse(document.content, {
      sourceType: 'module',
      sourceFilename: document.uri,
      plugins,
      errorRecovery: true,
      attachComment: false,
    })

    return {
      ast,
      diagnostics: ast.errors.map((error) =>
        createParseDiagnostic(error, document, options, 'parse-error'),
      ),
    }
  } catch (error) {
    return {
      diagnostics: [createParseDiagnostic(error, document, options, 'parse-failed')],
    }
  }
}
