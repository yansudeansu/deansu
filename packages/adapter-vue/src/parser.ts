import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { parse as parseRoot } from '@vue/compiler-dom'
import type { RootNode } from '@vue/compiler-dom'
import { parse } from '@vue/compiler-sfc'
import type { SFCDescriptor } from '@vue/compiler-sfc'
import { createVueSource } from './source.js'

interface VueParseResult {
  readonly descriptor?: SFCDescriptor
  readonly root?: RootNode
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function parseVueDocument(document: SourceDocument): VueParseResult {
  const source = createVueSource(document)

  try {
    const { descriptor, errors } = parse(document.content, {
      filename: document.uri,
      sourceMap: false,
      ignoreEmpty: false,
    })

    const diagnostics = errors.map((error): AnalysisDiagnostic => {
      const diagnostic: AnalysisDiagnostic = {
        code: 'vue-parse-error',
        severity: 'error',
        message: error.message,
        source: 'vue',
      }

      if (!('loc' in error) || !error.loc) {
        return diagnostic
      }

      const start = error.loc.start.offset
      const end = error.loc.end.offset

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
    })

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
      diagnostics: [
        {
          code: 'vue-parse-failed',
          severity: 'error',
          message: error instanceof Error ? error.message : String(error),
          source: 'vue',
        },
      ],
    }
  }
}
