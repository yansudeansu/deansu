import ignore from 'ignore'
import { lstat } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readBoundedTextFile } from './bounded-file-reader.js'
import { isPathWithin } from './path-containment.js'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'

const maxIgnoreFileBytes = 1024 * 1024

export type GitignoreMatcher = ReturnType<typeof ignore>

function escapeDirectory(directory: string): string {
  return directory.replace(/[\\*?[\]]/g, '\\$&')
}

function trimTrailingSpaces(pattern: string): string {
  let end = pattern.length

  while (end > 0 && pattern[end - 1] === ' ') {
    let backslashes = 0

    for (let index = end - 2; index >= 0 && pattern[index] === '\\'; index -= 1) {
      backslashes += 1
    }

    if (backslashes % 2 !== 0) {
      break
    }

    end -= 1
  }

  return pattern.slice(0, end)
}

function normalizePatterns(content: string, directory: string): string[] {
  const prefix = escapeDirectory(directory)

  return content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(trimTrailingSpaces)
    .flatMap((line) => {
      if (line.trim().length === 0 || line.startsWith('#')) {
        return []
      }

      const negative = line.startsWith('!')
      const pattern = negative ? line.slice(1) : line

      if (pattern.length === 0) {
        return []
      }

      const anchored = pattern.startsWith('/')
      const body = anchored ? pattern.slice(1) : pattern
      const directoryOnly = body.endsWith('/')
      const path = directoryOnly ? body.slice(0, -1) : body

      if (path.length === 0) {
        return []
      }

      const scopedPattern =
        anchored || path.includes('/') ? `/${prefix}/${body}` : `/${prefix}/**/${body}`

      return [`${negative ? '!' : ''}${scopedPattern}`]
    })
}

export async function loadGitignore(
  directory: string,
  relativeDirectory: string,
  inherited: GitignoreMatcher | undefined,
  diagnostics: ProjectDiscoveryDiagnostic[],
): Promise<GitignoreMatcher | undefined> {
  const filePath = join(directory, '.gitignore')
  const result = await readBoundedTextFile(filePath, maxIgnoreFileBytes)

  if (result.kind === 'missing') {
    return inherited
  }

  function report(message: string): GitignoreMatcher | undefined {
    diagnostics.push({
      uri: pathToFileURL(filePath).href,
      code: 'node-invalid-gitignore',
      message,
      severity: 'warning',
      source: 'node',
    })

    return inherited
  }

  if (result.kind !== 'loaded') {
    return report(`Unable to load .gitignore: ${result.kind}`)
  }

  try {
    const matcher = ignore({ ignorecase: false })

    if (inherited !== undefined) {
      matcher.add(inherited)
    }

    matcher.add(
      relativeDirectory === ''
        ? result.content
        : normalizePatterns(result.content, relativeDirectory),
    )

    return matcher
  } catch {
    return report('Unable to parse .gitignore')
  }
}

export async function findGitignoreRoot(rootPath: string): Promise<string> {
  let directory = rootPath

  while (true) {
    try {
      const metadata = await lstat(directory)

      if (!metadata.isDirectory()) {
        return rootPath
      }
    } catch {
      return rootPath
    }

    try {
      const metadata = await lstat(join(directory, '.git'))

      if (metadata.isDirectory() || metadata.isFile()) {
        return directory
      }
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
        return rootPath
      }
    }

    const parent = dirname(directory)

    if (parent === directory) {
      return rootPath
    }

    directory = parent
  }
}

export function gitignoreRelativePath(rootPath: string, filePath: string): string {
  return relative(rootPath, filePath).split(sep).join('/')
}

export async function loadAncestorGitignore(
  gitRoot: string,
  rootPath: string,
  diagnostics: ProjectDiscoveryDiagnostic[],
): Promise<{
  readonly matcher: GitignoreMatcher | undefined
  readonly excluded: boolean
}> {
  const relativePath = gitignoreRelativePath(gitRoot, rootPath)

  let matcher: GitignoreMatcher | undefined
  let directory = gitRoot

  if (relativePath !== '') {
    for (const segment of relativePath.split('/')) {
      matcher = await loadGitignore(
        directory,
        gitignoreRelativePath(gitRoot, directory),
        matcher,
        diagnostics,
      )

      directory = join(directory, segment)

      if (matcher?.ignores(`${gitignoreRelativePath(gitRoot, directory)}/`)) {
        return { matcher, excluded: true }
      }
    }
  }

  return { matcher, excluded: false }
}

export async function isGitignoredFile(
  gitRoot: string,
  filePath: string,
  diagnostics: ProjectDiscoveryDiagnostic[],
): Promise<boolean> {
  if (filePath === gitRoot || !isPathWithin(gitRoot, filePath)) {
    return false
  }

  const directory = dirname(filePath)
  const ancestors = await loadAncestorGitignore(gitRoot, directory, diagnostics)

  if (ancestors.excluded) {
    return true
  }

  const matcher = await loadGitignore(
    directory,
    gitignoreRelativePath(gitRoot, directory),
    ancestors.matcher,
    diagnostics,
  )

  return matcher?.ignores(gitignoreRelativePath(gitRoot, filePath)) ?? false
}
