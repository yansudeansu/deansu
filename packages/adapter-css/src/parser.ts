import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import type { parse, StyleSheet } from 'css-tree'
import { defaultCssParser } from './selector-grammar.js'

export interface CssParseResult {
  readonly stylesheet: StyleSheet | undefined
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function parseCssDocument(
  document: SourceDocument,
  parseStylesheet: typeof parse = defaultCssParser,
): CssParseResult {
  const resolveLocation = createSourceLocationResolver(document)
  const diagnostics: AnalysisDiagnostic[] = []

  try {
    const stylesheet = parseStylesheet(document.content, {
      context: 'stylesheet',
      filename: document.uri,
      positions: true,
      onParseError(error, fallbackNode) {
        const location = fallbackNode.loc

        diagnostics.push({
          code: 'css-syntax-error',
          severity: 'error',
          message: error.message,
          source: 'css',
          ...(location && {
            location: resolveLocation(location.start.offset, location.end.offset),
          }),
        })
      },
    })

    if (stylesheet.type !== 'StyleSheet') {
      throw new Error('Expected a CSS stylesheet')
    }

    return { stylesheet, diagnostics }
  } catch (error) {
    return {
      stylesheet: undefined,
      diagnostics: [
        ...diagnostics,
        {
          code: 'css-parse-failed',
          severity: 'error',
          message: error instanceof Error ? error.message : String(error),
          source: 'css',
        },
      ],
    }
  }
}
