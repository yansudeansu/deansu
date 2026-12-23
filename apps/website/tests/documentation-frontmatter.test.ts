import { describe, expect, it } from 'vitest'
import { parseDocumentationContent } from '../src/content/documentation/frontmatter.js'
import { documentationArticles } from '../src/content/documentation/index.js'

const frontmatter = [
  '---',
  'title: Investigating style conflicts',
  'label: Style conflicts',
  'description: Discover competing CSS declarations.',
  'keywords:',
  '  - CSS not working',
  '  - "!important"',
  '---',
].join('\n')

const body = '\n## Example\n\nInvestigate your styles.\n'

const source = `${frontmatter}\n${body}`

describe('parseDocumentationContent', () => {
  it('extracts metadata and preserves the Markdown body', () => {
    expect(parseDocumentationContent(source, 'style-conflicts')).toEqual({
      title: 'Investigating style conflicts',
      label: 'Style conflicts',
      description: 'Discover competing CSS declarations.',
      keywords: ['CSS not working', '!important'],
      source: body,
    })
  })

  it('uses the title as the label when no label is provided', () => {
    const content = parseDocumentationContent(
      source.replace('label: Style conflicts\n', ''),
      'style-conflicts',
    )

    expect(content.label).toBe(content.title)
  })

  it('normalizes surrounding whitespace in metadata values', () => {
    const content = parseDocumentationContent(
      [
        '---',
        'title: " Documentation "',
        'label: " Introduction "',
        'description: " Learn about Deansu. "',
        'keywords: [" CSS ", " analysis "]',
        '---',
        'Article content.',
      ].join('\n'),
      'introduction',
    )

    expect(content).toEqual({
      title: 'Documentation',
      label: 'Introduction',
      description: 'Learn about Deansu.',
      keywords: ['CSS', 'analysis'],
      source: 'Article content.',
    })
  })

  it('supports CRLF line endings', () => {
    expect(parseDocumentationContent(source.replaceAll('\n', '\r\n'), 'style-conflicts')).toEqual(
      parseDocumentationContent(source, 'style-conflicts'),
    )
  })

  it('preserves subsequent Markdown thematic breaks', () => {
    const content = parseDocumentationContent(
      `${source}\n---\n\nMore content.\n`,
      'style-conflicts',
    )

    expect(content.source).toBe(`${body}\n---\n\nMore content.\n`)
  })

  it('rejects Markdown without frontmatter', () => {
    expect(() => parseDocumentationContent('# Documentation', 'introduction')).toThrow(
      'Documentation article "introduction" is missing frontmatter.',
    )
  })

  it('rejects unclosed frontmatter', () => {
    expect(() => parseDocumentationContent('---\ntitle: Documentation', 'introduction')).toThrow(
      'Documentation article "introduction" has unclosed frontmatter.',
    )
  })

  it('rejects malformed YAML', () => {
    expect(() => parseDocumentationContent('---\ntitle: [\n---\n', 'introduction')).toThrow(
      'Documentation article "introduction" has invalid YAML frontmatter.',
    )
  })

  it.each(['', 'Documentation', '- Documentation'])(
    'rejects frontmatter that is not a metadata object: %s',
    (metadata) => {
      expect(() => parseDocumentationContent(`---\n${metadata}\n---\n`, 'introduction')).toThrow(
        'Documentation article "introduction" requires a metadata object.',
      )
    },
  )

  it.each([
    {
      field: 'title',
      original: 'title: Investigating style conflicts',
      replacement: '',
    },
    {
      field: 'title',
      original: 'title: Investigating style conflicts',
      replacement: 'title: 42',
    },
    {
      field: 'label',
      original: 'label: Style conflicts',
      replacement: 'label: ""',
    },
    {
      field: 'description',
      original: 'description: Discover competing CSS declarations.',
      replacement: '',
    },
    {
      field: 'description',
      original: 'description: Discover competing CSS declarations.',
      replacement: 'description: "   "',
    },
  ])('rejects invalid $field metadata', ({ field, original, replacement }) => {
    expect(() =>
      parseDocumentationContent(source.replace(original, replacement), 'style-conflicts'),
    ).toThrow(`requires a non-empty "${field}" field`)
  })

  it.each(['', 'keywords: []', 'keywords: CSS', 'keywords: [CSS, 42]', 'keywords: [CSS, " "]'])(
    'rejects invalid keywords: %s',
    (keywords) => {
      const content = source.replace('keywords:\n  - CSS not working\n  - "!important"', keywords)

      expect(() => parseDocumentationContent(content, 'style-conflicts')).toThrow(
        'requires a non-empty array of keywords',
      )
    },
  )
})

describe('documentation metadata', () => {
  it('provides searchable metadata for every registered article', () => {
    expect(documentationArticles.length).toBeGreaterThan(0)

    for (const article of documentationArticles) {
      expect(article.title).not.toBe('')
      expect(article.label).not.toBe('')
      expect(article.description).not.toBe('')
      expect(article.keywords.length).toBeGreaterThan(0)
      expect(article.source.trim()).not.toBe('')
      expect(article.source.trimStart()).not.toMatch(/^---\n/)
    }
  })
})
