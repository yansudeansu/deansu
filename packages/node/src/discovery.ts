import type { LanguageId, SourceDocument } from '@deansu/contracts'
import type { Dirent } from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'
import { createExclusionMatcher } from './exclusions.js'
import { defaultMaxFileBytes, loadSourceDocument, validateMaxFileBytes } from './source-loader.js'

export interface ProjectDiscoveryOptions {
  readonly selectLanguageId: (relativePath: string) => LanguageId | undefined
  readonly exclusions?: readonly string[]
  readonly maxFileBytes?: number
}

export interface ProjectDiscoveryResult {
  readonly rootUri: string
  readonly documents: readonly SourceDocument[]
  readonly diagnostics: readonly ProjectDiscoveryDiagnostic[]
}

export async function discoverProject(
  directory: string,
  options: ProjectDiscoveryOptions,
): Promise<ProjectDiscoveryResult> {
  const rootPath = resolve(directory)
  const rootUri = pathToFileURL(rootPath).href
  const maxFileBytes = options.maxFileBytes ?? defaultMaxFileBytes
  const isExcluded = createExclusionMatcher(options.exclusions)

  validateMaxFileBytes(maxFileBytes)

  const documents: SourceDocument[] = []
  const diagnostics: ProjectDiscoveryDiagnostic[] = []

  async function readDirectory(directoryPath: string, isRoot: boolean): Promise<readonly Dirent[]> {
    const uri = pathToFileURL(directoryPath).href
    const severity = isRoot ? 'error' : 'warning'

    try {
      const metadata = await lstat(directoryPath)

      if (!metadata.isDirectory()) {
        diagnostics.push({
          uri,
          code: 'node-not-directory',
          message: 'Project path is not a regular directory',
          severity,
          source: 'node',
        })

        return []
      }

      return await readdir(directoryPath, { withFileTypes: true })
    } catch {
      diagnostics.push({
        uri,
        code: 'node-unreadable-directory',
        message: 'Unable to read project directory',
        severity,
        source: 'node',
      })

      return []
    }
  }

  async function visitDirectory(directoryPath: string, prefix: string): Promise<void> {
    const entries = await readDirectory(directoryPath, prefix === '')

    const orderedEntries = entries.toSorted(
      (first, second) => Number(first.name > second.name) - Number(first.name < second.name),
    )

    for (const entry of orderedEntries) {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name

      if (isExcluded(relativePath)) {
        continue
      }

      const filePath = join(directoryPath, entry.name)

      if (entry.isDirectory()) {
        await visitDirectory(filePath, relativePath)

        continue
      }

      if (!entry.isFile()) {
        continue
      }

      const languageId = options.selectLanguageId(relativePath)

      if (languageId === undefined) {
        continue
      }

      const result = await loadSourceDocument(filePath, languageId, maxFileBytes)

      if (result.kind === 'loaded') {
        documents.push(result.document)
      } else {
        diagnostics.push(result.diagnostic)
      }
    }
  }

  await visitDirectory(rootPath, '')

  return {
    rootUri,
    documents,
    diagnostics,
  }
}
