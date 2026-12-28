import type { SourceDocumentProvenance } from '@deansu/contracts'
import { realpath, stat } from 'node:fs/promises'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'
import { isDefaultExcluded } from './exclusions.js'
import { isGitignoredFile } from './gitignore.js'
import { resolvePackageEntry } from './package-entry.js'
import { locatePackage } from './package-lookup.js'
import { parsePackageSpecifier } from './package-specifier.js'
import { isPathWithin } from './path-containment.js'
import type { ResourceConfiguration } from './project-configuration.js'

export interface PackageResourceResolutionOptions {
  readonly workspaceRoot: string
  readonly resources: Required<ResourceConfiguration>
  readonly isExcluded?: (uri: string) => boolean
  readonly gitignore?: {
    readonly rootPath: string
    readonly diagnostics: ProjectDiscoveryDiagnostic[]
  }
}

export type PackageResourceResolution =
  | {
      readonly kind: 'resolved'
      readonly uri: string
      readonly provenance: SourceDocumentProvenance
    }
  | {
      readonly kind: 'excluded'
      readonly uri: string
    }
  | {
      readonly kind: 'missing' | 'unsupported'
    }

const forbiddenPackageDirectories = new Set(['.git', '.hg', '.svn', 'node_modules'])

function isAllowedPackagePath(rootPath: string, targetPath: string): boolean {
  return (
    targetPath !== rootPath &&
    isPathWithin(rootPath, targetPath) &&
    !relative(rootPath, targetPath)
      .split(sep)
      .some((segment) => forbiddenPackageDirectories.has(segment.toLowerCase()))
  )
}

export async function resolvePackageResource(
  specifier: string,
  importerUri: string,
  options: PackageResourceResolutionOptions,
): Promise<PackageResourceResolution> {
  const parsed = parsePackageSpecifier(specifier)

  if (parsed === undefined) {
    return { kind: 'unsupported' }
  }

  try {
    const importerPath = fileURLToPath(importerUri)
    const located = await locatePackage(parsed, importerPath, options.workspaceRoot)

    if (located.kind !== 'found') {
      return { kind: located.kind }
    }

    const { rootPath, lookupPath, manifest, origin } = located.package
    const entry = resolvePackageEntry(manifest, parsed)

    if (entry === undefined) {
      return { kind: 'unsupported' }
    }

    const lookupUri = pathToFileURL(resolve(lookupPath, entry)).href

    if (options.isExcluded?.(lookupUri)) {
      return {
        kind: 'excluded',
        uri: pathToFileURL(resolve(rootPath, entry)).href,
      }
    }

    return await resolvePackageTarget(
      resolve(rootPath, entry),
      {
        origin,
        packageName: parsed.packageName,
        packageRootUri: pathToFileURL(rootPath).href,
      },
      options,
    )
  } catch {
    return { kind: 'unsupported' }
  }
}

function isGeneratedPackageResource(rootPath: string, targetPath: string): boolean {
  return relative(rootPath, targetPath).split(sep).slice(0, -1).some(isDefaultExcluded)
}

async function resolvePackageTarget(
  targetPath: string,
  provenance: SourceDocumentProvenance,
  options: PackageResourceResolutionOptions,
): Promise<PackageResourceResolution> {
  try {
    const rootPath = fileURLToPath(provenance.packageRootUri)
    const { origin } = provenance

    if (!isAllowedPackagePath(rootPath, targetPath)) {
      return { kind: 'unsupported' }
    }

    const targetUri = pathToFileURL(targetPath).href
    const enabled =
      origin === 'workspace' ? options.resources.workspace : options.resources.dependencies

    if (!enabled || options.isExcluded?.(targetUri)) {
      return { kind: 'excluded', uri: targetUri }
    }

    const canonicalPath = await realpath(targetPath)

    if (!isAllowedPackagePath(rootPath, canonicalPath)) {
      return { kind: 'unsupported' }
    }

    const uri = pathToFileURL(canonicalPath).href

    if (options.isExcluded?.(uri)) {
      return { kind: 'excluded', uri }
    }

    if (!(await stat(canonicalPath)).isFile()) {
      return { kind: 'unsupported' }
    }

    if (
      origin === 'workspace' &&
      options.gitignore !== undefined &&
      !isGeneratedPackageResource(rootPath, canonicalPath) &&
      (await isGitignoredFile(
        options.gitignore.rootPath,
        canonicalPath,
        options.gitignore.diagnostics,
      ))
    ) {
      return { kind: 'excluded', uri }
    }

    return {
      kind: 'resolved',
      uri,
      provenance,
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return { kind: 'missing' }
    }

    return { kind: 'unsupported' }
  }
}

export async function resolvePackageRelativeResource(
  specifier: string,
  importerUri: string,
  provenance: SourceDocumentProvenance,
  options: PackageResourceResolutionOptions,
): Promise<PackageResourceResolution> {
  if (
    specifier.length === 0 ||
    /[\s\\:?#%]/.test(specifier) ||
    specifier.startsWith('/') ||
    specifier.startsWith('@') ||
    specifier.startsWith('~')
  ) {
    return { kind: 'unsupported' }
  }

  try {
    const rootPath = fileURLToPath(provenance.packageRootUri)
    const importerPath = await realpath(fileURLToPath(importerUri))

    if (!isAllowedPackagePath(rootPath, importerPath)) {
      return { kind: 'unsupported' }
    }

    const targetPath = resolve(dirname(importerPath), specifier)

    return await resolvePackageTarget(targetPath, provenance, options)
  } catch {
    return { kind: 'unsupported' }
  }
}
