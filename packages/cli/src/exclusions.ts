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

export function createExclusionMatcher(
  exclusions: readonly string[] = [],
): (relativePath: string) => boolean {
  const patterns = exclusions.flatMap((pattern) =>
    pattern.endsWith('/**') ? [pattern, pattern.slice(0, -3)] : [pattern],
  )

  return (relativePath) =>
    defaultExcludedDirectories.has(posix.basename(relativePath)) ||
    patterns.some((pattern) => posix.matchesGlob(relativePath, pattern))
}
