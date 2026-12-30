import type { LanguageId } from '@deansu/contracts'
import type { ResourceAcquirer } from '@deansu/core'
import { realpath } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'
import type { ProjectDiscoveryResult } from './discovery.js'
import { createFilesystemResourceResolver } from './filesystem-resource-resolution.js'
import { findGitignoreRoot } from './gitignore.js'
import {
  resolvePackageRelativeResource,
  resolvePackageResource,
  type PackageResourceResolutionOptions,
} from './package-resource-resolution.js'
import { isPathWithin } from './path-containment.js'
import { loadSourceDocument } from './source-loader.js'
import { findWorkspaceRoot } from './workspace-root.js'

const maxAttempts = 4096
const maxDocuments = 1024
const maxTotalBytes = 32 * 1024 * 1024

export interface FilesystemResourceAcquisitionOptions {
  readonly discovery: ProjectDiscoveryResult
  readonly selectLanguageId: (relativePath: string) => LanguageId | undefined
}

export interface FilesystemResourceAcquisition {
  readonly acquireResource: ResourceAcquirer
  readonly diagnostics: readonly ProjectDiscoveryDiagnostic[]
}

/**
 * Creates a bounded resource acquisition service for one project analysis.
 */
export async function createFilesystemResourceAcquisition({
  discovery,
  selectLanguageId,
}: FilesystemResourceAcquisitionOptions): Promise<FilesystemResourceAcquisition> {
  const diagnostics: ProjectDiscoveryDiagnostic[] = []
  const localResolver = createFilesystemResourceResolver(discovery.rootUri)

  if (discovery.diagnostics.some(({ severity }) => severity === 'error')) {
    return {
      acquireResource: async (importer, specifier) => localResolver(specifier, importer.uri),
      diagnostics,
    }
  }

  const rootPath = fileURLToPath(discovery.rootUri)
  let canonicalRoot: string
  let workspaceRoot: string

  try {
    canonicalRoot = await realpath(rootPath)
    workspaceRoot = await findWorkspaceRoot(canonicalRoot)
  } catch {
    diagnostics.push({
      uri: discovery.rootUri,
      code: 'node-resource-acquisition-unavailable',
      message: 'Unable to initialize project resource acquisition',
      severity: 'warning',
      source: 'node',
    })

    return {
      acquireResource: async (importer, specifier) => localResolver(specifier, importer.uri),
      diagnostics,
    }
  }

  const knownUris = new Map<string, string>()

  let attempts = 0
  let acquiredDocuments = 0
  let acquiredBytes = 0
  let limitReported = false

  for (const document of discovery.documents) {
    const canonicalPath = resolve(canonicalRoot, relative(rootPath, fileURLToPath(document.uri)))

    knownUris.set(pathToFileURL(canonicalPath).href, document.uri)
  }

  function isExplicitlyExcluded(uri: string): boolean {
    const targetPath = fileURLToPath(uri)

    return (
      discovery.isExplicitlyExcluded(uri) ||
      (isPathWithin(canonicalRoot, targetPath) &&
        discovery.isExplicitlyExcluded(
          pathToFileURL(resolve(rootPath, relative(canonicalRoot, targetPath))).href,
        ))
    )
  }

  const packageOptions: PackageResourceResolutionOptions = {
    workspaceRoot,
    resources: discovery.resources,
    isExcluded: isExplicitlyExcluded,
    ...(discovery.respectGitignore
      ? {
          gitignore: {
            rootPath: await findGitignoreRoot(workspaceRoot),
            diagnostics,
          },
        }
      : {}),
  }

  function reportLimit(uri: string): void {
    if (limitReported) {
      return
    }

    limitReported = true

    diagnostics.push({
      uri,
      code: 'node-resource-acquisition-limit',
      message: 'Project resource acquisition limit reached',
      severity: 'warning',
      source: 'node',
    })
  }

  const acquireResource: ResourceAcquirer = async (importer, specifier, mode) => {
    const local = localResolver(specifier, importer.uri)
    const provenance = importer.provenance
    const explicitRelative = specifier.startsWith('./') || specifier.startsWith('../')

    if (provenance === undefined && local.kind === 'resolved') {
      const canonicalUri = pathToFileURL(
        resolve(canonicalRoot, relative(rootPath, fileURLToPath(local.uri))),
      ).href

      if (discovery.isExcluded(local.uri) || isExplicitlyExcluded(local.uri)) {
        return { kind: 'excluded', uri: local.uri }
      }

      const knownUri = knownUris.get(canonicalUri)

      if (knownUri !== undefined) {
        return { kind: 'resolved', uri: knownUri }
      }
    }

    if (provenance === undefined && (explicitRelative || mode === 'relative-url')) {
      return local
    }

    if (attempts >= maxAttempts) {
      reportLimit(importer.uri)
      return { kind: 'unsupported' }
    }

    attempts += 1

    let resolution =
      provenance !== undefined && (mode === 'relative-url' || !specifier.startsWith('@'))
        ? await resolvePackageRelativeResource(specifier, importer.uri, provenance, packageOptions)
        : await resolvePackageResource(specifier, importer.uri, packageOptions)

    if (
      provenance !== undefined &&
      mode !== 'relative-url' &&
      !explicitRelative &&
      !specifier.startsWith('@') &&
      resolution.kind === 'missing'
    ) {
      if (attempts >= maxAttempts) {
        reportLimit(importer.uri)
        return { kind: 'unsupported' }
      }

      attempts += 1
      resolution = await resolvePackageResource(specifier, importer.uri, packageOptions)
    }

    if (resolution.kind !== 'resolved') {
      if (provenance === undefined && resolution.kind === 'missing' && local.kind === 'resolved') {
        return local
      }

      return resolution
    }

    const { uri } = resolution
    const knownUri = knownUris.get(uri)

    if (knownUri !== undefined) {
      return { kind: 'resolved', uri: knownUri }
    }

    if (acquiredDocuments >= maxDocuments || acquiredBytes >= maxTotalBytes) {
      reportLimit(importer.uri)
      return { kind: 'unsupported' }
    }

    const filePath = fileURLToPath(uri)
    const languageId = selectLanguageId(relative(workspaceRoot, filePath))

    if (languageId === undefined) {
      return { kind: 'unsupported' }
    }

    const result = await loadSourceDocument(
      filePath,
      languageId,
      Math.min(discovery.maxFileBytes, maxTotalBytes - acquiredBytes),
    )

    if (result.kind === 'skipped') {
      diagnostics.push(result.diagnostic)
      return { kind: 'missing', uri }
    }

    const document = {
      ...result.document,
      provenance: resolution.provenance,
    }

    const documentBytes = Buffer.byteLength(document.content, 'utf8')

    if (documentBytes > maxTotalBytes - acquiredBytes) {
      reportLimit(importer.uri)
      return { kind: 'unsupported' }
    }

    acquiredDocuments += 1
    acquiredBytes += documentBytes
    knownUris.set(uri, uri)

    return { kind: 'acquired', document }
  }

  return { acquireResource, diagnostics }
}
