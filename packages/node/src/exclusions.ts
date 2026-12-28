import { posix } from 'node:path'

const defaultExcludedDirectories = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'build',
  'out',
  'coverage',
  '.turbo',
  '.cache',
  '.next',
  '.nuxt',
  '.output',
  'storybook-static',
])

export function isDefaultExcluded(relativePath: string): boolean {
  return defaultExcludedDirectories.has(posix.basename(relativePath))
}

export function createExplicitExclusionMatcher(
  exclusions: readonly string[] = [],
): (relativePath: string) => boolean {
  const patterns = exclusions.flatMap((pattern) =>
    pattern.endsWith('/**') ? [pattern, pattern.slice(0, -3)] : [pattern],
  )

  return (relativePath) => patterns.some((pattern) => posix.matchesGlob(relativePath, pattern))
}

export function createExclusionMatcher(
  exclusions: readonly string[] = [],
): (relativePath: string) => boolean {
  const isExplicitlyExcluded = createExplicitExclusionMatcher(exclusions)

  return (relativePath) => isDefaultExcluded(relativePath) || isExplicitlyExcluded(relativePath)
}
