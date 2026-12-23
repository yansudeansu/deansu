import { markdown } from './markdown.js'

export interface ChangelogEntry {
  readonly category: string
  readonly source: string
  readonly packages: readonly string[]
}

export interface ChangelogRelease {
  readonly version: string
  readonly entries: readonly ChangelogEntry[]
}

interface PendingEntry {
  readonly category: string
  readonly source: string
  readonly packages: Set<string>
}

export function createChangelog(sources: readonly string[]): readonly ChangelogRelease[] {
  const releases = new Map<string, Map<string, PendingEntry>>()

  for (const source of sources) {
    const lines = source.split(/\r\n?|\n/)
    const tokens = markdown.parse(source, {})

    let packageName = ''
    let version = ''
    let category = 'Changes'

    for (const [index, token] of tokens.entries()) {
      if (token.type === 'heading_open' && token.level === 0) {
        const heading = tokens[index + 1]?.content.trim() ?? ''

        switch (token.tag) {
          case 'h1':
            packageName = heading
            break
          case 'h2':
            version = heading
            category = 'Changes'
            break
          case 'h3':
            category = heading
            break
        }

        continue
      }

      if (
        token.type !== 'list_item_open' ||
        token.level !== 1 ||
        !token.map ||
        !packageName ||
        !version
      ) {
        continue
      }

      const [start, end] = token.map
      const firstLine = lines[start]?.trim() ?? ''

      if (/^[-+*]\s+Updated dependencies(?:\s+\[[^\]]+\])?\s*$/.test(firstLine)) {
        continue
      }

      const entrySource = lines.slice(start, end).join('\n').trimEnd()
      const key = JSON.stringify([category, entrySource])

      let entries = releases.get(version)

      if (!entries) {
        entries = new Map<string, PendingEntry>()
        releases.set(version, entries)
      }

      const existing = entries.get(key)

      if (existing) {
        existing.packages.add(packageName)
      } else {
        entries.set(key, {
          category,
          source: entrySource,
          packages: new Set([packageName]),
        })
      }
    }
  }

  return Array.from(releases, ([version, entries]) => ({
    version,
    entries: Array.from(entries.values(), ({ category, source, packages }) => ({
      category,
      source,
      packages: Array.from(packages).sort(),
    })),
  })).sort((first, second) => second.version.localeCompare(first.version, 'en', { numeric: true }))
}

const sources = import.meta.glob<string>('../../../../packages/*/CHANGELOG.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

export const changelog = createChangelog(Object.values(sources))
