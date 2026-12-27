import type { SourceDocument, StylingAdapter, StylingAnalysisResult } from '@deansu/contracts'
import { analyzeDocument } from './document-analysis.js'

interface CacheEntry {
  readonly document: SourceDocument
  readonly pending: Promise<StylingAnalysisResult>
}

export interface ContextualStyleCache {
  readonly analyze: (
    document: SourceDocument,
    adapter: StylingAdapter,
  ) => Promise<StylingAnalysisResult>
}

/**
 * Reuses contextual styling analysis within a project snapshot.
 *
 * Adapter instances identify their configuration. Scope projection
 * remains independent of cached authored findings.
 */
export function createContextualStyleCache(): ContextualStyleCache {
  const entries = new WeakMap<StylingAdapter, Map<string, CacheEntry>>()

  function analyze(
    document: SourceDocument,
    adapter: StylingAdapter,
  ): Promise<StylingAnalysisResult> {
    let documents = entries.get(adapter)

    if (!documents) {
      documents = new Map()
      entries.set(adapter, documents)
    }

    const existing = documents.get(document.uri)

    if (
      existing &&
      existing.document.languageId === document.languageId &&
      existing.document.content === document.content
    ) {
      return existing.pending
    }

    const snapshot = Object.freeze({
      uri: document.uri,
      languageId: document.languageId,
      content: document.content,
    })

    const pending = analyzeDocument(snapshot, adapter).then((analysis) => {
      if (analysis.kind !== 'styling') {
        throw new Error('Expected contextual styling analysis')
      }

      return analysis.result
    })

    documents.set(document.uri, {
      document: snapshot,
      pending,
    })

    return pending
  }

  return Object.freeze({ analyze })
}
