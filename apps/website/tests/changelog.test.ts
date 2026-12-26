import { describe, expect, it } from 'vitest'
import { changelog, createChangelog } from '../src/content/changelog.js'
import { markdown } from '../src/content/markdown.js'

describe('createChangelog', () => {
  it('parses release titles, introductions and feature sections', () => {
    const source = [
      '# Changelog',
      '',
      '## v0.2.0 — Developer tools',
      '',
      'Explore and understand CSS.',
      '',
      '### Command-line interface',
      '',
      'Analyze local projects.',
      '',
      '- Discover source files.',
      '- Generate JSON reports.',
      '',
      'Affected packages: `@deansu/cli`, `@deansu/core`',
    ].join('\n')

    expect(createChangelog(source)).toEqual([
      {
        version: '0.2.0',
        title: 'Developer tools',
        introduction: 'Explore and understand CSS.',
        entries: [
          {
            title: 'Command-line interface',
            source: [
              'Analyze local projects.',
              '',
              '- Discover source files.',
              '- Generate JSON reports.',
            ].join('\n'),
            packages: ['@deansu/cli', '@deansu/core'],
          },
        ],
      },
    ])
  })

  it('preserves the authored feature order', () => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      '### Playground',
      '',
      'Explore styles.',
      '',
      '### Analysis engine',
      '',
      'Analyze styles.',
    ].join('\n')

    expect(createChangelog(source)[0]?.entries.map((entry) => entry.title)).toEqual([
      'Playground',
      'Analysis engine',
    ])
  })

  it('orders releases by descending numeric version', () => {
    const source = [
      '## v0.9.0 — Earlier release',
      '',
      'Earlier features.',
      '',
      '## v0.10.0 — Latest release',
      '',
      'Latest features.',
      '',
      '## v0.2.0 — Initial tools',
      '',
      'Initial features.',
    ].join('\n')

    expect(createChangelog(source).map((release) => release.version)).toEqual([
      '0.10.0',
      '0.9.0',
      '0.2.0',
    ])
  })

  it('keeps introductions and feature sections within their release', () => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      'New tools.',
      '',
      '### Playground',
      '',
      'Explore styles.',
      '',
      '## v0.1.0 — Analysis engine',
      '',
      'Initial engine.',
    ].join('\n')

    expect(createChangelog(source)).toEqual([
      {
        version: '0.2.0',
        title: 'Developer tools',
        introduction: 'New tools.',
        entries: [
          {
            title: 'Playground',
            source: 'Explore styles.',
            packages: [],
          },
        ],
      },
      {
        version: '0.1.0',
        title: 'Analysis engine',
        introduction: 'Initial engine.',
        entries: [],
      },
    ])
  })

  it('supports feature sections without a release introduction', () => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      '### Playground',
      '',
      'Explore styles.',
    ].join('\n')

    expect(createChangelog(source)[0]).toEqual({
      version: '0.2.0',
      title: 'Developer tools',
      introduction: '',
      entries: [
        {
          title: 'Playground',
          source: 'Explore styles.',
          packages: [],
        },
      ],
    })
  })

  it('extracts multiline package metadata and removes duplicates', () => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      '### Playground',
      '',
      'Explore styles.',
      '',
      'Affected packages: `@deansu/website`, `@deansu/ui`,',
      '`@deansu/website`, `@deansu/core`',
    ].join('\n')

    expect(createChangelog(source)[0]?.entries[0]).toEqual({
      title: 'Playground',
      source: 'Explore styles.',
      packages: ['@deansu/website', '@deansu/ui', '@deansu/core'],
    })
  })

  it('preserves Markdown following package metadata', () => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      '### Playground',
      '',
      'Explore styles.',
      '',
      'Affected packages: `@deansu/website`',
      '',
      'Additional details.',
    ].join('\n')

    expect(createChangelog(source)[0]?.entries[0]?.source).toBe(
      'Explore styles.\n\n\nAdditional details.',
    )
  })

  it('preserves nested Markdown and headings inside fenced code blocks', () => {
    const content = [
      '- Explore styles.',
      '  - Inspect definitions.',
      '',
      '```markdown',
      '## v9.0.0 — Example',
      '### Example section',
      'Affected packages: `@example/package`',
      '```',
      '',
      '#### Additional details',
      '',
      'More information.',
    ].join('\n')

    const source = ['## v0.2.0 — Developer tools', '', '### Playground', '', content].join('\n')

    const releases = createChangelog(source)

    expect(releases).toHaveLength(1)
    expect(releases[0]?.entries).toEqual([
      {
        title: 'Playground',
        source: content,
        packages: [],
      },
    ])
  })

  it('does not interpret nested package metadata as feature metadata', () => {
    const content = '- Affected packages: `@example/package`'
    const source = ['## v0.2.0 — Developer tools', '', '### Playground', '', content].join('\n')

    expect(createChangelog(source)[0]?.entries[0]).toEqual({
      title: 'Playground',
      source: content,
      packages: [],
    })
  })

  it.each(['\n', '\r\n', '\r'])('supports %j line endings', (lineEnding) => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      'Release introduction.',
      '',
      '### Playground',
      '',
      'Explore styles.',
      '',
      'Affected packages: `@deansu/website`',
    ].join(lineEnding)

    expect(createChangelog(source)).toEqual([
      {
        version: '0.2.0',
        title: 'Developer tools',
        introduction: 'Release introduction.',
        entries: [
          {
            title: 'Playground',
            source: 'Explore styles.',
            packages: ['@deansu/website'],
          },
        ],
      },
    ])
  })

  it.each([
    '',
    '# Changelog',
    '## v0.2.0 — Developer tools',
    '## Unreleased\n\nUpcoming changes.',
    '## 0.2.0\n\nMissing release title.',
    '### Playground\n\nMissing release heading.',
  ])('ignores empty or invalid releases: %j', (source) => {
    expect(createChangelog(source)).toEqual([])
  })

  it('does not include unrelated sections in the preceding release', () => {
    const source = [
      '## v0.2.0 — Developer tools',
      '',
      'Release introduction.',
      '',
      '## Unreleased',
      '',
      'Upcoming changes.',
      '',
      '### Upcoming feature',
      '',
      'Not released yet.',
    ].join('\n')

    expect(createChangelog(source)).toEqual([
      {
        version: '0.2.0',
        title: 'Developer tools',
        introduction: 'Release introduction.',
        entries: [],
      },
    ])
  })
})

describe('Markdown rendering', () => {
  it('renders Markdown formatting', () => {
    expect(markdown.render('**Deansu**')).toContain('<strong>Deansu</strong>')
  })

  it('does not render embedded raw HTML or unsafe links', () => {
    expect(markdown.render('<script>alert(1)</script>')).not.toContain('<script>')
    expect(markdown.render('[Unsafe](javascript:alert(1))')).not.toContain('href="javascript:')
  })
})

describe('Public changelog', () => {
  it('preserves the historical analysis engine release', () => {
    const release = changelog.find((entry) => entry.version === '0.1.0')

    expect(release?.title).toBe('Analysis engine')
    expect(release?.introduction).toContain(
      'Initial release of the framework-independent Deansu analysis engine.',
    )
    expect(release?.entries.flatMap((entry) => entry.packages)).toEqual([
      '@deansu/adapter-css',
      '@deansu/adapter-html',
      '@deansu/contracts',
      '@deansu/core',
    ])
  })

  it('documents the developer tools release', () => {
    const release = changelog.find((entry) => entry.version === '0.2.0')

    expect(release?.title).toBe('Developer tools')
    expect(release?.entries.map((entry) => entry.title)).toEqual([
      'Command-line interface',
      'Interactive CSS playground',
      'Style dependency graph',
      'Analysis engine improvements',
      'Design system',
      'Public website',
    ])
  })

  it('provides unique release versions and feature titles', () => {
    const versions = changelog.map((release) => release.version)

    expect(new Set(versions).size).toBe(versions.length)

    for (const release of changelog) {
      const titles = release.entries.map((entry) => entry.title)

      expect(new Set(titles).size).toBe(titles.length)
    }
  })
})
