import { lstat, realpath } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { readBoundedTextFile } from './bounded-file-reader.js'

const maxManifestBytes = 1024 * 1024

async function hasPnpmWorkspace(directory: string): Promise<boolean> {
  try {
    return (await lstat(join(directory, 'pnpm-workspace.yaml'))).isFile()
  } catch {
    return false
  }
}

async function hasPackageWorkspaces(directory: string): Promise<boolean> {
  const result = await readBoundedTextFile(join(directory, 'package.json'), maxManifestBytes)

  if (result.kind !== 'loaded') {
    return false
  }

  try {
    const manifest: unknown = JSON.parse(result.content)

    if (typeof manifest !== 'object' || manifest === null || !('workspaces' in manifest)) {
      return false
    }

    const workspaces = manifest.workspaces

    return (
      Array.isArray(workspaces) ||
      (typeof workspaces === 'object' &&
        workspaces !== null &&
        'packages' in workspaces &&
        Array.isArray(workspaces.packages))
    )
  } catch {
    return false
  }
}

export async function findWorkspaceRoot(rootPath: string): Promise<string> {
  const canonicalRoot = await realpath(rootPath)
  let directory = canonicalRoot

  while (true) {
    if ((await hasPnpmWorkspace(directory)) || (await hasPackageWorkspaces(directory))) {
      return directory
    }

    const parent = dirname(directory)

    if (parent === directory) {
      return canonicalRoot
    }

    directory = parent
  }
}
