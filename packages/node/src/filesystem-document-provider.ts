import type { DocumentProvider } from '@deansu/contracts'
import { createSourceDocumentIndex } from '@deansu/core'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'
import { discoverProject, type ProjectDiscoveryOptions } from './discovery.js'

export interface FilesystemDocumentSnapshot {
  readonly rootUri: string
  readonly provider: DocumentProvider
  readonly diagnostics: readonly ProjectDiscoveryDiagnostic[]
}

/**
 * Acquires local source documents and exposes a read-only filesystem snapshot.
 *
 * Filesystem changes are not reflected until a new snapshot is acquired.
 */
export async function createFilesystemDocumentProvider(
  directory: string,
  options: ProjectDiscoveryOptions,
): Promise<FilesystemDocumentSnapshot> {
  const discovery = await discoverProject(directory, options)
  const index = createSourceDocumentIndex()

  for (const document of discovery.documents) {
    index.register(document)
  }

  const provider: DocumentProvider = Object.freeze({
    get: index.get,
    isExcluded: discovery.isExcluded,
    list: () => Object.freeze(index.list()),
  })

  const diagnostics = Object.freeze(
    discovery.diagnostics.map((diagnostic) => Object.freeze({ ...diagnostic })),
  )

  return Object.freeze({
    rootUri: discovery.rootUri,
    provider,
    diagnostics,
  })
}
