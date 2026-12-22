import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { parse, parseFragment, type DefaultTreeAdapterTypes, type ParserError } from 'parse5'

export type HtmlParseMode = 'document' | 'fragment'

export interface HtmlParseResult {
  readonly root:
    DefaultTreeAdapterTypes.Document | DefaultTreeAdapterTypes.DocumentFragment | undefined
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

/**
 * Parses an HTML document or fragment while preserving source locations
 * and recoverable parser diagnostics.
 */
export function parseHtmlDocument(
  document: SourceDocument,
  mode: HtmlParseMode = 'document',
): HtmlParseResult {
  const diagnostics: AnalysisDiagnostic[] = []
  const resolveLocation = createSourceLocationResolver(document)

  const onParseError = ({ code, startOffset, endOffset }: ParserError): void => {
    const hasLocation =
      Number.isInteger(startOffset) &&
      Number.isInteger(endOffset) &&
      startOffset >= 0 &&
      endOffset >= startOffset &&
      endOffset <= document.content.length

    diagnostics.push({
      code: `html-${code}`,
      severity: 'error',
      message: code.replaceAll('-', ' '),
      source: 'html',
      ...(hasLocation ? { location: resolveLocation(startOffset, endOffset) } : {}),
    })
  }

  try {
    const options = {
      sourceCodeLocationInfo: true,
      onParseError,
    }

    const root =
      mode === 'document'
        ? parse(document.content, options)
        : parseFragment(document.content, options)

    return { root, diagnostics }
  } catch (error) {
    return {
      root: undefined,
      diagnostics: [
        ...diagnostics,
        {
          code: 'html-parse-failed',
          severity: 'error',
          message: error instanceof Error ? error.message : String(error),
          source: 'html',
        },
      ],
    }
  }
}
