import type { ResourceResolutionMode, SourceDocument } from '@deansu/contracts'
import type { ResourceAcquirer } from './resource-acquisition.js'
import type {
  ResourceSpecifierResolution,
  ResourceSpecifierResolver,
} from './resource-resolution.js'
import type { SourceDocumentIndex } from './source-document-index.js'

interface ResourceAcquisitionSessionOptions {
  readonly documents: SourceDocumentIndex
  readonly acquireResource: ResourceAcquirer
  readonly resolveSpecifier: ResourceSpecifierResolver
  readonly isCurrent: () => boolean
}

export function createResourceAcquisitionSession({
  documents,
  acquireResource,
  resolveSpecifier,
  isCurrent,
}: ResourceAcquisitionSessionOptions) {
  const resolutions = new Map<string, Map<string, ResourceSpecifierResolution>>()

  let version = 0

  async function acquire(
    importer: SourceDocument,
    specifier: string,
    mode?: ResourceResolutionMode,
  ): Promise<SourceDocument | undefined> {
    if (!isCurrent()) {
      return
    }

    let references = resolutions.get(importer.uri)

    if (!references) {
      references = new Map()
      resolutions.set(importer.uri, references)
    }

    const key = JSON.stringify([specifier, mode])

    if (references.has(key)) {
      return
    }

    const result = await (mode === undefined
      ? acquireResource(importer, specifier)
      : acquireResource(importer, specifier, mode))

    if (!isCurrent()) {
      return
    }

    version += 1

    if (result.kind === 'acquired') {
      const { document } = result

      const isNew = !documents.has(document.uri)

      if (isNew) {
        documents.register(document)
      }

      references.set(key, {
        kind: 'resolved',
        uri: document.uri,
      })

      return isNew ? documents.get(document.uri) : undefined
    }

    references.set(key, Object.freeze({ ...result }))

    return undefined
  }

  const resolve: ResourceSpecifierResolver = (specifier, importerUri, mode) =>
    resolutions.get(importerUri)?.get(JSON.stringify([specifier, mode])) ??
    (mode === undefined
      ? resolveSpecifier(specifier, importerUri)
      : resolveSpecifier(specifier, importerUri, mode))

  return Object.freeze({
    acquire,
    resolve,
    get version() {
      return version
    },
  })
}
