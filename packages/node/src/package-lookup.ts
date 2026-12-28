import { lstat, realpath, stat } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import { readBoundedTextFile } from './bounded-file-reader.js'
import { isPathWithin } from './path-containment.js'
import type { PackageSpecifier } from './package-specifier.js'

const maxManifestBytes = 1024 * 1024

export interface LocatedPackage {
  readonly rootPath: string
  readonly lookupPath: string
  readonly manifest: Readonly<Record<string, unknown>>
  readonly origin: 'workspace' | 'dependency'
}

export type PackageLookupResult =
  | { readonly kind: 'found'; readonly package: LocatedPackage }
  | { readonly kind: 'missing' | 'unsupported' }

export async function locatePackage(
  specifier: PackageSpecifier,
  importerPath: string,
  workspaceRoot: string,
): Promise<PackageLookupResult> {
  try {
    const canonicalImporter = await realpath(importerPath)

    if (!isPathWithin(workspaceRoot, canonicalImporter)) {
      return { kind: 'unsupported' }
    }

    let directory = dirname(canonicalImporter)

    while (isPathWithin(workspaceRoot, directory)) {
      const candidate = join(directory, 'node_modules', specifier.packageName)

      let exists = true

      try {
        await lstat(candidate)
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
          exists = false
        } else {
          return { kind: 'unsupported' }
        }
      }

      if (exists) {
        const rootPath = await realpath(candidate)

        if (
          rootPath === workspaceRoot ||
          !isPathWithin(workspaceRoot, rootPath) ||
          !(await stat(rootPath)).isDirectory()
        ) {
          return { kind: 'unsupported' }
        }

        const result = await readBoundedTextFile(join(rootPath, 'package.json'), maxManifestBytes)

        if (result.kind !== 'loaded') {
          return { kind: 'unsupported' }
        }

        const manifest: unknown = JSON.parse(result.content)

        if (typeof manifest !== 'object' || manifest === null || Array.isArray(manifest)) {
          return { kind: 'unsupported' }
        }

        const segments = relative(workspaceRoot, rootPath).split(sep)

        return {
          kind: 'found',
          package: {
            rootPath,
            lookupPath: candidate,
            manifest: manifest as Record<string, unknown>,
            origin: segments.includes('node_modules') ? 'dependency' : 'workspace',
          },
        }
      }

      if (directory === workspaceRoot) {
        break
      }

      directory = dirname(directory)
    }

    return { kind: 'missing' }
  } catch {
    return { kind: 'unsupported' }
  }
}
