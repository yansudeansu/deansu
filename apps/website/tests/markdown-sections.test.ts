import { describe, expect, it } from 'vitest'
import { renderMarkdownSections } from '../src/content/markdown-sections.js'

describe('renderMarkdownSections', () => {
  it('separates headings from surrounding Markdown content', () => {
    const sections = renderMarkdownSections('Introduction.\n\n## Source mapping\n\nSome content.')

    expect(sections).toEqual([
      {
        kind: 'html',
        html: '<p>Introduction.</p>\n',
      },
      {
        kind: 'heading',
        level: 2,
        id: 'source-mapping',
        text: 'Source mapping',
        hasLinks: false,
        html: 'Source mapping',
      },
      {
        kind: 'html',
        html: '<p>Some content.</p>\n',
      },
    ])
  })

  it('namespaces heading IDs while preserving duplicate and reserved ID handling', () => {
    const sections = renderMarkdownSections(
      '## Overview\n\n## Overview',
      ['release--overview'],
      true,
      'release--',
    )

    expect(sections.map((section) => section.kind === 'heading' && section.id)).toEqual([
      'release--overview-2',
      'release--overview-3',
    ])
  })

  it('preserves inline heading formatting', () => {
    expect(renderMarkdownSections('### Using `mapAttributeValue` and **ranges**')).toEqual([
      {
        kind: 'heading',
        level: 3,
        id: 'using-mapattributevalue-and-ranges',
        text: 'Using mapAttributeValue and ranges',
        hasLinks: false,
        html: 'Using <code>mapAttributeValue</code> and <strong>ranges</strong>',
      },
    ])
  })

  it.each([1, 2, 3, 4, 5, 6])('preserves heading level %i', (level) => {
    expect(renderMarkdownSections('#'.repeat(level) + ' Example')).toEqual([
      {
        kind: 'heading',
        level,
        id: 'example',
        text: 'Example',
        hasLinks: false,
        html: 'Example',
      },
    ])
  })

  it.each(['\n', '  \n'])('normalizes multiline heading text with %j', (separator) => {
    const sections = renderMarkdownSections('Source' + separator + 'mapping\n---')

    expect(sections).toEqual([
      {
        kind: 'heading',
        level: 2,
        id: 'source-mapping',
        text: 'Source mapping',
        hasLinks: false,
        html: expect.any(String),
      },
    ])
  })

  it('provides a fallback identifier for an empty heading', () => {
    expect(renderMarkdownSections('##')).toEqual([
      {
        kind: 'heading',
        level: 2,
        id: 'section',
        text: '',
        hasLinks: false,
        html: '',
      },
    ])
  })

  it('detects authored links in headings', () => {
    expect(renderMarkdownSections('## Read the [API reference](/docs/packages/core)')).toEqual([
      {
        kind: 'heading',
        level: 2,
        id: 'read-the-api-reference',
        text: 'Read the API reference',
        hasLinks: true,
        html: 'Read the <a href="/docs/packages/core">API reference</a>',
      },
    ])
  })

  it('generates unique IDs for repeated headings', () => {
    const sections = renderMarkdownSections('## Example\n\n## Example\n\n### Example')

    expect(sections.map((section) => section.kind === 'heading' && section.id)).toEqual([
      'example',
      'example-2',
      'example-3',
    ])
  })

  it('avoids collisions with explicitly numbered headings', () => {
    const sections = renderMarkdownSections('## Example\n\n## Example-2\n\n## Example')

    expect(sections.map((section) => section.kind === 'heading' && section.id)).toEqual([
      'example',
      'example-2',
      'example-3',
    ])
  })

  it('preserves Unicode letters in heading IDs', () => {
    expect(renderMarkdownSections('## Återanvändning 日本語')).toEqual([
      {
        kind: 'heading',
        level: 2,
        id: 'återanvändning-日本語',
        text: 'Återanvändning 日本語',
        hasLinks: false,
        html: 'Återanvändning 日本語',
      },
    ])
  })

  it('provides a fallback for headings containing only punctuation', () => {
    const sections = renderMarkdownSections('## !!!\n\n## ???')

    expect(sections.map((section) => section.kind === 'heading' && section.id)).toEqual([
      'section',
      'section-2',
    ])
  })

  it('preserves nested Markdown structures', () => {
    const sections = renderMarkdownSections('> ## Quoted heading\n> Content')

    expect(sections).toEqual([
      {
        kind: 'html',
        html: '<blockquote>\n<h2>Quoted heading</h2>\n<p>Content</p>\n</blockquote>\n',
      },
    ])
  })

  it('does not interpret headings inside fenced code blocks', () => {
    const sections = renderMarkdownSections(['```', '## Not a heading', '```'].join('\n'))

    expect(sections).toHaveLength(1)
    expect(sections[0]).toMatchObject({
      kind: 'html',
      html: expect.stringContaining('## Not a heading'),
    })
  })

  it('preserves Markdown HTML escaping', () => {
    expect(renderMarkdownSections('## <script>alert(1)</script>')).toEqual([
      {
        kind: 'heading',
        level: 2,
        id: 'scriptalert1script',
        text: '<script>alert(1)</script>',
        hasLinks: false,
        html: '&lt;script&gt;alert(1)&lt;/script&gt;',
      },
    ])
  })

  it('returns no sections for empty Markdown', () => {
    expect(renderMarkdownSections('')).toEqual([])
  })

  it('generates independent heading IDs for each document', () => {
    expect(renderMarkdownSections('## Overview')).toEqual(renderMarkdownSections('## Overview'))
  })

  it('reserves article title identifiers when generating section anchors', () => {
    const sections = renderMarkdownSections(
      '## Rules and styling contexts\n\n## Rules and styling contexts',
      ['rules-and-styling-contexts'],
    )

    expect(sections.flatMap((section) => (section.kind === 'heading' ? [section.id] : []))).toEqual(
      ['rules-and-styling-contexts-2', 'rules-and-styling-contexts-3'],
    )
  })
})

describe('Mermaid diagram sections', () => {
  const source = 'flowchart TD\n  A --> B\n'
  const fence = '```mermaid\n' + source + '```'

  it('preserves diagrams between ordinary Markdown sections', () => {
    const sections = renderMarkdownSections('## Overview\n\n' + fence + '\n\nSome content.')

    expect(sections.map((section) => section.kind)).toEqual(['heading', 'diagram', 'html'])

    expect(sections[1]).toMatchObject({
      kind: 'diagram',
      source,
      html: expect.stringContaining('data-copy-code'),
    })
  })

  it('recognizes diagrams without heading anchors', () => {
    const sections = renderMarkdownSections('## Overview\n\n' + fence, [], false)

    expect(sections.map((section) => section.kind)).toEqual(['html', 'diagram'])
  })

  it('preserves multiple diagrams', () => {
    const sections = renderMarkdownSections(fence + '\n\n' + fence)

    expect(sections.map((section) => section.kind)).toEqual(['diagram', 'diagram'])
  })

  it('preserves nested diagrams as ordinary code blocks', () => {
    const quoted = fence
      .split('\n')
      .map((line) => '> ' + line)
      .join('\n')

    expect(renderMarkdownSections(quoted)).toEqual([
      {
        kind: 'html',
        html: expect.stringContaining('<blockquote>'),
      },
    ])
  })

  it('escapes HTML in diagram source fallback', () => {
    const sections = renderMarkdownSections('```mermaid\n<script>alert(1)</script>\n```')

    expect(sections[0]).toMatchObject({
      kind: 'diagram',
      html: expect.stringContaining('&lt;script&gt;'),
    })
  })
})
