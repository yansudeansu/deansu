import { parse } from '@babel/parser'
import type { File, ParserOptions } from '@babel/parser'
import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { createAngularSource } from './source.js'

interface AngularParseResult {
  readonly ast?: File
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function createParseDiagnostic(
  error: unknown,
  document: SourceDocument,
  source: ReturnType<typeof createAngularSource>,
  code: 'angular-parse-error' | 'angular-parse-failed',
): AnalysisDiagnostic {
  const diagnostic: AnalysisDiagnostic = {
    code,
    severity: 'error',
    message: error instanceof Error ? error.message : String(error),
    source: 'angular',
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
    location: source.location(error.pos, error.pos),
  }
}

export function parseAngularDocument(document: SourceDocument): AngularParseResult {
  if (document.languageId !== 'typescript') {
    return {
      diagnostics: [
        {
          code: 'angular-unsupported-language',
          severity: 'error',
          message: `Unsupported language: ${document.languageId}`,
          source: 'angular',
        },
      ],
    }
  }

  const source = createAngularSource(document)

  const options: ParserOptions = {
    sourceType: 'module',
    sourceFilename: document.uri,
    plugins: ['decorators-legacy', 'typescript'],
    errorRecovery: true,
    attachComment: false,
  }

  try {
    const ast = parse(document.content, options)

    return {
      ast,
      diagnostics: ast.errors.map((error) =>
        createParseDiagnostic(error, document, source, 'angular-parse-error'),
      ),
    }
  } catch (error) {
    return {
      diagnostics: [createParseDiagnostic(error, document, source, 'angular-parse-failed')],
    }
  }
}
