import { parse } from '@babel/parser'
import type { File, ParserOptions } from '@babel/parser'
import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { createReactSource } from './source.js'

interface ReactParseResult {
  readonly ast?: File
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function createParseDiagnostic(
  error: unknown,
  document: SourceDocument,
  source: ReturnType<typeof createReactSource>,
  code: 'react-parse-error' | 'react-parse-failed',
): AnalysisDiagnostic {
  const diagnostic: AnalysisDiagnostic = {
    code,
    severity: 'error',
    message: error instanceof Error ? error.message : String(error),
    source: 'react',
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

export function parseReactDocument(document: SourceDocument): ReactParseResult {
  if (document.languageId !== 'javascriptreact' && document.languageId !== 'typescriptreact') {
    return {
      diagnostics: [
        {
          code: 'react-unsupported-language',
          severity: 'error',
          message: `Unsupported language: ${document.languageId}`,
          source: 'react',
        },
      ],
    }
  }

  const source = createReactSource(document)

  const options: ParserOptions = {
    sourceType: 'module',
    sourceFilename: document.uri,
    plugins: document.languageId === 'typescriptreact' ? ['jsx', 'typescript'] : ['jsx'],
    errorRecovery: true,
    attachComment: false,
  }

  try {
    const ast = parse(document.content, options)

    return {
      ast,
      diagnostics: ast.errors.map((error) =>
        createParseDiagnostic(error, document, source, 'react-parse-error'),
      ),
    }
  } catch (error) {
    return {
      diagnostics: [createParseDiagnostic(error, document, source, 'react-parse-failed')],
    }
  }
}
