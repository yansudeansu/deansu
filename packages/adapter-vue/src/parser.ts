import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { parse as parseRoot } from '@vue/compiler-dom'
import type { RootNode } from '@vue/compiler-dom'
import { parse } from '@vue/compiler-sfc'
import type { SFCDescriptor } from '@vue/compiler-sfc'
import { createVueSource } from './source.js'

interface VueTemplateParseResult {
  readonly root?: RootNode
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

interface VueParseResult extends VueTemplateParseResult {
  readonly descriptor?: SFCDescriptor
}

function createParseDiagnostic(
  error: Error,
  document: SourceDocument,
  source: ReturnType<typeof createVueSource>,
): AnalysisDiagnostic {
  const diagnostic: AnalysisDiagnostic = {
    code: 'vue-parse-error',
    severity: 'error',
    message: error.message,
    source: 'vue',
  }

  if (!('loc' in error) || !error.loc) {
    return diagnostic
  }

  const location = error.loc as {
    readonly start: { readonly offset: number }
    readonly end: { readonly offset: number }
  }

  const start = location.start.offset
  const end = location.end.offset

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end < start ||
    end > document.content.length
  ) {
    return diagnostic
  }

  return {
    ...diagnostic,
    location: source.location(start, end),
  }
}

function createParseFailure(error: unknown): AnalysisDiagnostic {
  return {
    code: 'vue-parse-failed',
    severity: 'error',
    message: error instanceof Error ? error.message : String(error),
    source: 'vue',
  }
}

export function parseVueDocument(document: SourceDocument): VueParseResult {
  const source = createVueSource(document)

  try {
    const { descriptor, errors } = parse(document.content, {
      filename: document.uri,
      sourceMap: false,
      ignoreEmpty: false,
    })

    const diagnostics = errors.map((error) => createParseDiagnostic(error, document, source))

    const root = parseRoot(document.content, {
      parseMode: 'sfc',
      onError: () => {
        // Parser diagnostics are already collected by compiler-sfc.
      },
    })

    return {
      descriptor,
      root,
      diagnostics,
    }
  } catch (error) {
    return {
      diagnostics: [createParseFailure(error)],
    }
  }
}

export function parseVueTemplate(document: SourceDocument): VueTemplateParseResult {
  const source = createVueSource(document)
  const diagnostics: AnalysisDiagnostic[] = []

  try {
    const root = parseRoot(document.content, {
      parseMode: 'html',
      onError: (error) => {
        diagnostics.push(createParseDiagnostic(error, document, source))
      },
    })

    return {
      root,
      diagnostics,
    }
  } catch (error) {
    return {
      diagnostics: [...diagnostics, createParseFailure(error)],
    }
  }
}
