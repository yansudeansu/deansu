import type { SourceDocument, SourceDocumentProvenance } from '@deansu/contracts'

export function snapshotSourceDocument(document: SourceDocument): SourceDocument {
  return Object.freeze({
    uri: document.uri,
    languageId: document.languageId,
    content: document.content,
    ...(document.provenance
      ? {
          provenance: Object.freeze({
            origin: document.provenance.origin,
            packageName: document.provenance.packageName,
            packageRootUri: document.provenance.packageRootUri,
          }),
        }
      : {}),
  })
}

export function hasSameDocumentProvenance(
  left: SourceDocumentProvenance | undefined,
  right: SourceDocumentProvenance | undefined,
): boolean {
  return (
    left?.origin === right?.origin &&
    left?.packageName === right?.packageName &&
    left?.packageRootUri === right?.packageRootUri
  )
}
