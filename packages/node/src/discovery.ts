import type { LanguageId, SourceDocument } from '@deansu/contracts'
import type { Dirent } from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isPathWithin } from './path-containment.js'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'
import { createExclusionMatcher, createExplicitExclusionMatcher } from './exclusions.js'
import {
  findGitignoreRoot,
  gitignoreRelativePath,
  loadAncestorGitignore,
  loadGitignore,
  type GitignoreMatcher,
} from './gitignore.js'
import { defaultMaxFileBytes, loadSourceDocument, validateMaxFileBytes } from './source-loader.js'

import {
  loadProjectConfiguration,
  type DiscoveryConfiguration,
  type ResourceConfiguration,
} from './project-configuration.js'

export interface ProjectDiscoveryOptions extends DiscoveryConfiguration {
  readonly resources?: ResourceConfiguration
  readonly selectLanguageId: (relativePath: string) => LanguageId | undefined
}

export interface ProjectDiscoveryResult {
  readonly rootUri: string
  readonly resources: Required<ResourceConfiguration>
  readonly maxFileBytes: number
  readonly respectGitignore: boolean
  readonly documents: readonly SourceDocument[]
  readonly isExcluded: (uri: string) => boolean
  readonly isExplicitlyExcluded: (uri: string) => boolean
  readonly diagnostics: readonly ProjectDiscoveryDiagnostic[]
}

export async function discoverProject(
  directory: string,
  options: ProjectDiscoveryOptions,
): Promise<ProjectDiscoveryResult> {
  const rootPath = resolve(directory)
  const rootUri = pathToFileURL(rootPath).href
  if (options.maxFileBytes !== undefined) {
    validateMaxFileBytes(options.maxFileBytes)
  }

  let maxFileBytes = options.maxFileBytes ?? defaultMaxFileBytes
  let resources: Required<ResourceConfiguration> = {
    workspace: options.resources?.workspace ?? true,
    dependencies: options.resources?.dependencies ?? true,
  }
  let isExcluded = createExclusionMatcher()
  let isExplicitlyExcluded = createExplicitExclusionMatcher()
  let include: readonly string[] | undefined
  let languages: ReadonlySet<LanguageId> | undefined
  let respectGitignore = options.respectGitignore ?? true
  let gitignoreRoot = rootPath

  const documents: SourceDocument[] = []
  const diagnostics: ProjectDiscoveryDiagnostic[] = []
  const excludedFiles = new Set<string>()
  const excludedDirectories = new Set<string>()

  function recordExclusion(filePath: string, entry: Dirent): void {
    if (entry.isDirectory()) {
      excludedDirectories.add(filePath)
    } else if (entry.isFile()) {
      excludedFiles.add(filePath)
    }
  }

  function isResourceExcluded(uri: string): boolean {
    let filePath: string

    try {
      filePath = fileURLToPath(uri)
    } catch {
      return false
    }

    if (!isPathWithin(rootPath, filePath)) {
      return false
    }

    if (excludedFiles.has(filePath)) {
      return true
    }

    let directory = filePath

    while (true) {
      if (excludedDirectories.has(directory)) {
        return true
      }

      if (directory === rootPath) {
        return false
      }

      const parent = dirname(directory)

      if (parent === directory) {
        return false
      }

      directory = parent
    }
  }

  function isResourceExplicitlyExcluded(uri: string): boolean {
    let filePath: string

    try {
      filePath = fileURLToPath(uri)
    } catch {
      return false
    }

    if (!isPathWithin(rootPath, filePath)) {
      return false
    }

    let current = filePath

    while (current !== rootPath) {
      if (isExplicitlyExcluded(gitignoreRelativePath(rootPath, current))) {
        return true
      }

      current = dirname(current)
    }

    return false
  }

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

  async function visitDirectory(
    directoryPath: string,
    prefix: string,
    inherited?: GitignoreMatcher,
  ): Promise<void> {
    const diagnosticCount = diagnostics.length
    const entries = await readDirectory(directoryPath, prefix === '')

    if (diagnostics.length !== diagnosticCount) {
      return
    }

    let matcher = inherited

    if (prefix === '') {
      const result = await loadProjectConfiguration(rootPath)

      if (result.kind === 'invalid') {
        diagnostics.push(result.diagnostic)
        return
      }

      const configuration = result.configuration.discovery ?? {}
      const resourceConfiguration = result.configuration.resources

      resources = {
        workspace: options.resources?.workspace ?? resourceConfiguration?.workspace ?? true,
        dependencies:
          options.resources?.dependencies ?? resourceConfiguration?.dependencies ?? true,
      }

      maxFileBytes = options.maxFileBytes ?? configuration.maxFileBytes ?? defaultMaxFileBytes

      const exclusions = options.exclude ?? configuration.exclude

      isExcluded = createExclusionMatcher(exclusions)
      isExplicitlyExcluded = createExplicitExclusionMatcher(exclusions)

      const includedPatterns = options.include ?? configuration.include
      include = includedPatterns === undefined ? undefined : [...includedPatterns]

      const selectedLanguages = options.languages ?? configuration.languages
      languages = selectedLanguages === undefined ? undefined : new Set(selectedLanguages)

      respectGitignore = options.respectGitignore ?? configuration.respectGitignore ?? true

      if (respectGitignore) {
        gitignoreRoot = await findGitignoreRoot(rootPath)

        const ancestors = await loadAncestorGitignore(gitignoreRoot, rootPath, diagnostics)

        if (ancestors.excluded) {
          excludedDirectories.add(rootPath)
          return
        }

        matcher = ancestors.matcher
      }
    }

    if (respectGitignore) {
      matcher = await loadGitignore(
        directoryPath,
        gitignoreRelativePath(gitignoreRoot, directoryPath),
        matcher,
        diagnostics,
      )
    }

    const orderedEntries = entries.toSorted(
      (first, second) => Number(first.name > second.name) - Number(first.name < second.name),
    )

    for (const entry of orderedEntries) {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name

      const filePath = join(directoryPath, entry.name)

      if (isExcluded(relativePath)) {
        recordExclusion(filePath, entry)
        continue
      }

      if (matcher !== undefined) {
        const ignorePath = gitignoreRelativePath(gitignoreRoot, filePath)

        if (matcher.ignores(entry.isDirectory() ? `${ignorePath}/` : ignorePath)) {
          recordExclusion(filePath, entry)
          continue
        }
      }

      if (entry.isDirectory()) {
        await visitDirectory(filePath, relativePath, matcher)

        continue
      }

      if (!entry.isFile()) {
        continue
      }

      if (
        include !== undefined &&
        !include.some((pattern) => posix.matchesGlob(relativePath, pattern))
      ) {
        excludedFiles.add(filePath)
        continue
      }

      const languageId = options.selectLanguageId(relativePath)

      if (languageId === undefined) {
        continue
      }

      if (languages !== undefined && !languages.has(languageId)) {
        excludedFiles.add(filePath)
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
    resources,
    maxFileBytes,
    respectGitignore,
    documents,
    diagnostics,
    isExcluded: isResourceExcluded,
    isExplicitlyExcluded: isResourceExplicitlyExcluded,
  }
}
