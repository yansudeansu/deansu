import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import { parse } from 'svelte/compiler'
import type { AST } from 'svelte/compiler'
import { createSvelteSource } from './source.js'
import type { SvelteSource } from './source.js'
import { recoverSvelteStylesheet } from './style-recovery.js'

interface SvelteParseResult {
  readonly root?: AST.Root
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function createParseDiagnostic(error: unknown, source: SvelteSource): AnalysisDiagnostic {
  const diagnostic: AnalysisDiagnostic = {
    code: 'svelte-parse-failed',
    severity: 'error',
    message: error instanceof Error ? error.message : String(error),
    source: 'svelte',
  }

  if (!(error instanceof Error) || !('code' in error) || typeof error.code !== 'string') {
    return diagnostic
  }

  const parseDiagnostic: AnalysisDiagnostic = {
    ...diagnostic,
    code: 'svelte-parse-error',
  }

  if (!('position' in error) || !Array.isArray(error.position)) {
    return parseDiagnostic
  }

  const [start, end] = error.position

  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end < start ||
    end > source.content.length
  ) {
    return parseDiagnostic
  }

  return {
    ...parseDiagnostic,
    location: source.location(start, end),
  }
}

export function parseSvelteDocument(document: SourceDocument): SvelteParseResult {
  const source = createSvelteSource(document)

  try {
    const root = parse(document.content, { modern: true })

    return {
      root,
      diagnostics: [],
    }
  } catch (error) {
    const root = recoverSvelteStylesheet(document.content)

    if (root) {
      return {
        root,
        diagnostics: [],
      }
    }

    return {
      diagnostics: [createParseDiagnostic(error, source)],
    }
  }
}
