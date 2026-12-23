import { describe, expect, it } from 'vitest'
import { createChangelog } from '../src/content/changelog.js'
import { markdown } from '../src/content/markdown.js'

function createSource(packageName: string, version: string, content: string): string {
  return `# ${packageName}\n\n## ${version}\n\n${content}`
}

describe('createChangelog', () => {
  it('consolidates identical notes across packages', () => {
    const content = '### Minor Changes\n\n- Initial release.\n\n  Additional details.'

    const releases = createChangelog([
      createSource('@deansu/core', '0.1.0', content),
      createSource('@deansu/contracts', '0.1.0', content),
    ])

    expect(releases).toEqual([
      {
        version: '0.1.0',
        entries: [
          {
            category: 'Minor Changes',
            source: '- Initial release.\n\n  Additional details.',
            packages: ['@deansu/contracts', '@deansu/core'],
          },
        ],
      },
    ])
  })

  it('preserves distinct changes within the same version', () => {
    const releases = createChangelog([
      createSource('@deansu/core', '0.1.0', '### Minor Changes\n\n- Core feature.'),
      createSource('@deansu/contracts', '0.1.0', '### Minor Changes\n\n- Contract feature.'),
    ])

    expect(releases[0]?.entries).toHaveLength(2)
  })

  it('preserves identical notes belonging to different change categories', () => {
    const releases = createChangelog([
      createSource('@deansu/core', '0.1.0', '### Minor Changes\n\n- Shared change.'),
      createSource('@deansu/contracts', '0.1.0', '### Patch Changes\n\n- Shared change.'),
    ])

    expect(releases[0]?.entries).toEqual([
      {
        category: 'Minor Changes',
        source: '- Shared change.',
        packages: ['@deansu/core'],
      },
      {
        category: 'Patch Changes',
        source: '- Shared change.',
        packages: ['@deansu/contracts'],
      },
    ])
  })

  it('keeps different package versions separate', () => {
    const content = '### Minor Changes\n\n- Shared feature.'

    const releases = createChangelog([
      createSource('@deansu/core', '0.2.0', content),
      createSource('@deansu/contracts', '0.1.0', content),
    ])

    expect(releases.map((release) => release.version)).toEqual(['0.2.0', '0.1.0'])
  })

  it('orders numeric version components in descending order', () => {
    const content = '### Minor Changes\n\n- Feature.'

    const releases = createChangelog([
      createSource('@deansu/core', '0.9.0', content),
      createSource('@deansu/contracts', '0.10.0', content),
      createSource('@deansu/cli', '0.2.0', content),
    ])

    expect(releases.map((release) => release.version)).toEqual(['0.10.0', '0.9.0', '0.2.0'])
  })

  it('uses the default category when no change category is provided', () => {
    const releases = createChangelog([createSource('@deansu/core', '0.1.0', '- Initial feature.')])

    expect(releases[0]?.entries).toEqual([
      {
        category: 'Changes',
        source: '- Initial feature.',
        packages: ['@deansu/core'],
      },
    ])
  })

  it('resets the change category when a new release begins', () => {
    const source = [
      '# @deansu/core',
      '',
      '## 0.2.0',
      '',
      '### Minor Changes',
      '',
      '- New feature.',
      '',
      '## 0.1.0',
      '',
      '- Initial feature.',
    ].join('\n')

    const releases = createChangelog([source])

    expect(releases).toEqual([
      {
        version: '0.2.0',
        entries: [
          {
            category: 'Minor Changes',
            source: '- New feature.',
            packages: ['@deansu/core'],
          },
        ],
      },
      {
        version: '0.1.0',
        entries: [
          {
            category: 'Changes',
            source: '- Initial feature.',
            packages: ['@deansu/core'],
          },
        ],
      },
    ])
  })

  it.each([
    '# @deansu/core\n\n- Missing release version.',
    '## 0.1.0\n\n- Missing package name.',
    '- Missing package name and release version.',
  ])('ignores entries without package and version metadata', (source) => {
    expect(createChangelog([source])).toEqual([])
  })

  it('preserves nested release note content without creating separate entries', () => {
    const content = [
      '### Minor Changes',
      '',
      '- Introduce analysis capabilities.',
      '',
      '  Additional details.',
      '',
      '  - Class discovery.',
      '  - Custom property tracing.',
    ].join('\n')

    const releases = createChangelog([createSource('@deansu/core', '0.1.0', content)])

    expect(releases[0]?.entries).toEqual([
      {
        category: 'Minor Changes',
        source: [
          '- Introduce analysis capabilities.',
          '',
          '  Additional details.',
          '',
          '  - Class discovery.',
          '  - Custom property tracing.',
        ].join('\n'),
        packages: ['@deansu/core'],
      },
    ])
  })

  it.each(['\n', '\r\n', '\r'])('preserves release notes using %j line endings', (lineEnding) => {
    const source = [
      '# @deansu/core',
      '',
      '## 0.1.0',
      '',
      '### Minor Changes',
      '',
      '- Initial release.',
      '',
      '  Additional details.',
    ].join(lineEnding)

    expect(createChangelog([source])).toEqual([
      {
        version: '0.1.0',
        entries: [
          {
            category: 'Minor Changes',
            source: '- Initial release.\n\n  Additional details.',
            packages: ['@deansu/core'],
          },
        ],
      },
    ])
  })

  it('omits dependency-only entries while preserving meaningful patch changes', () => {
    const source = createSource(
      '@deansu/core',
      '0.1.1',
      [
        '### Patch Changes',
        '',
        '- Fix selector analysis.',
        '- Updated dependencies',
        '  - @deansu/contracts@0.1.1',
      ].join('\n'),
    )

    const releases = createChangelog([source])

    expect(releases[0]?.entries).toEqual([
      {
        category: 'Patch Changes',
        source: '- Fix selector analysis.',
        packages: ['@deansu/core'],
      },
    ])
  })

  it.each([
    '- Updated dependencies',
    '- Updated dependencies [abc123]',
    '+ Updated dependencies',
    '* Updated dependencies',
  ])('omits releases containing only dependency updates: %s', (entry) => {
    const source = createSource(
      '@deansu/core',
      '0.1.1',
      ['### Patch Changes', '', entry, '  - @deansu/contracts@0.1.1'].join('\n'),
    )

    expect(createChangelog([source])).toEqual([])
  })

  it('preserves meaningful notes beginning with dependency update terminology', () => {
    const releases = createChangelog([
      createSource(
        '@deansu/core',
        '0.1.1',
        '### Patch Changes\n\n- Updated dependencies for improved CSS parsing.',
      ),
    ])

    expect(releases[0]?.entries).toEqual([
      {
        category: 'Patch Changes',
        source: '- Updated dependencies for improved CSS parsing.',
        packages: ['@deansu/core'],
      },
    ])
  })

  it('returns no releases when no changelog entries are available', () => {
    expect(createChangelog([])).toEqual([])
  })

  it('returns no releases for empty or heading-only changelogs', () => {
    expect(createChangelog(['', '# @deansu/core\n\n## 0.1.0\n\n### Minor Changes'])).toEqual([])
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
