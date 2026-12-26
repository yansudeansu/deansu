import source from '../../../../CHANGELOG.md?raw'
import { markdown } from './markdown.js'

export interface ChangelogEntry {
  readonly title: string
  readonly source: string
  readonly packages: readonly string[]
}

export interface ChangelogRelease {
  readonly version: string
  readonly title: string
  readonly introduction: string
  readonly entries: readonly ChangelogEntry[]
}

interface ChangelogHeading {
  readonly level: string
  readonly title: string
  readonly start: number
  readonly end: number
}

function createEntry(title: string, source: string): ChangelogEntry {
  const metadata = markdown.parse(source, {}).find((token, index, tokens) => {
    return (
      token.type === 'inline' &&
      tokens[index - 1]?.type === 'paragraph_open' &&
      tokens[index - 1]?.level === 0 &&
      token.content.startsWith('Affected packages:')
    )
  })

  if (!metadata?.map) {
    return { title, source, packages: [] }
  }

  const packages = Array.from(
    new Set(
      (metadata.children ?? [])
        .filter((token) => token.type === 'code_inline')
        .map((token) => token.content),
    ),
  )

  const [start, end] = metadata.map
  const lines = source.split('\n')

  return {
    title,
    source: [...lines.slice(0, start), ...lines.slice(end)].join('\n').trim(),
    packages,
  }
}

export function createChangelog(source: string): readonly ChangelogRelease[] {
  const lines = source.split(/\r\n?|\n/)
  const tokens = markdown.parse(source, {})
  const headings: ChangelogHeading[] = []

  for (const [index, token] of tokens.entries()) {
    if (
      token.type !== 'heading_open' ||
      token.level !== 0 ||
      !token.map ||
      (token.tag !== 'h2' && token.tag !== 'h3')
    ) {
      continue
    }

    headings.push({
      level: token.tag,
      title: tokens[index + 1]?.content.trim() ?? '',
      start: token.map[0],
      end: token.map[1],
    })
  }

  const releases: ChangelogRelease[] = []

  for (const [index, heading] of headings.entries()) {
    if (heading.level !== 'h2') {
      continue
    }

    const match = /^v(\d+\.\d+\.\d+) — (.+)$/.exec(heading.title)

    if (!match?.[1] || !match[2]) {
      continue
    }

    const following = headings.slice(index + 1)
    const nextRelease = following.findIndex((item) => item.level === 'h2')
    const sections = nextRelease === -1 ? following : following.slice(0, nextRelease)
    const releaseEnd =
      nextRelease === -1 ? lines.length : (following[nextRelease]?.start ?? lines.length)

    const introduction = lines
      .slice(heading.end, sections[0]?.start ?? releaseEnd)
      .join('\n')
      .trim()

    const entries = sections.map((section, sectionIndex) =>
      createEntry(
        section.title,
        lines
          .slice(section.end, sections[sectionIndex + 1]?.start ?? releaseEnd)
          .join('\n')
          .trim(),
      ),
    )

    if (!introduction && !entries.length) {
      continue
    }

    releases.push({
      version: match[1],
      title: match[2],
      introduction,
      entries,
    })
  }

  return releases.sort((first, second) =>
    second.version.localeCompare(first.version, 'en', { numeric: true }),
  )
}

export const changelog = createChangelog(source)
