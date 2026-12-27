import type { DocumentProvider, SourceDocument } from '@deansu/contracts'

export interface SourceDocumentIndex extends DocumentProvider {
  readonly size: number
  readonly register: (document: SourceDocument) => void
  readonly has: (uri: string) => boolean
  readonly remove: (uri: string) => boolean
}

export function createSourceDocumentIndex(): SourceDocumentIndex {
  const documents = new Map<string, SourceDocument>()

  return {
    get size() {
      return documents.size
    },

    register(document) {
      const snapshot = Object.freeze({
        uri: document.uri,
        languageId: document.languageId,
        content: document.content,
      })

      documents.set(snapshot.uri, snapshot)
    },

    get: (uri) => documents.get(uri),

    has: (uri) => documents.has(uri),

    remove: (uri) => documents.delete(uri),

    list: () => [...documents.values()],
  }
}
