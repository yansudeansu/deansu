import { describe, expect, it } from 'vitest'
import { searchDocumentation } from '../src/content/documentation/search.js'

describe('searchDocumentation', () => {
  it.each(['', '   ', '\n\t', '???', 'why is it'])(
    'returns no results for a query without search terms: %j',
    (query) => {
      expect(searchDocumentation(query)).toEqual([])
    },
  )

  it('returns no results when nothing matches', () => {
    expect(searchDocumentation('nonexistent-documentation-topic')).toEqual([])
  })

  it('provides article metadata and navigation information', () => {
    expect(searchDocumentation('installation')[0]).toEqual({
      title: 'Installation',
      description: 'Set up Deansu locally and run the command-line interface from source.',
      group: 'Getting started',
      href: '/docs/installation',
    })
  })

  it('supports partial words', () => {
    expect(searchDocumentation('inst')[0]?.title).toBe('Installation')
  })

  it('matches queries regardless of capitalization and whitespace', () => {
    expect(searchDocumentation('  CSS   NOT WORKING  ')).toEqual(
      searchDocumentation('css not working'),
    )
  })

  it('does not increase relevance for repeated search terms', () => {
    expect(searchDocumentation('installation installation')).toEqual(
      searchDocumentation('installation'),
    )
  })

  it.each([
    {
      query: 'why is my CSS crossed out?',
      title: 'Investigating style conflicts',
    },
    {
      query: 'unused classes',
      title: 'Finding class usages',
    },
    {
      query: 'undefined variable',
      title: 'Tracing custom properties',
    },
    {
      query: 'circular dependencies',
      title: 'Tracing custom properties',
    },
    {
      query: 'file size limit',
      title: 'Analyzing a project',
    },
  ])('matches developer terminology: $query', ({ query, title }) => {
    expect(searchDocumentation(query)[0]?.title).toBe(title)
  })

  it.each([
    {
      query: '--help',
      title: 'Command reference',
    },
    {
      query: '--version',
      title: 'Command reference',
    },
    {
      query: '!important',
      title: 'Investigating style conflicts',
    },
    {
      query: 'var()',
      title: 'Tracing custom properties',
    },
  ])('preserves meaningful syntax: $query', ({ query, title }) => {
    expect(searchDocumentation(query)[0]?.title).toBe(title)
  })

  it('searches the Markdown body', () => {
    expect(searchDocumentation('one-based line')[0]?.title).toBe('Reading analysis results')
  })

  it('matches terms across different metadata fields', () => {
    expect(searchDocumentation('class usages refactoring')[0]?.title).toBe('Finding class usages')
  })

  it('includes multiple matching articles', () => {
    const titles = searchDocumentation('--json').map((result) => result.title)

    expect(titles).toContain('Analyzing a project')
    expect(titles).toContain('Command reference')
    expect(titles).toContain('Reading analysis results')
  })

  it('requires all meaningful search terms to match', () => {
    expect(searchDocumentation('installation nonexistent-topic')).toEqual([])
  })

  it('prioritizes title matches over incidental content matches', () => {
    expect(searchDocumentation('command reference')[0]?.title).toBe('Command reference')
  })

  it('returns the correct URL for the documentation introduction', () => {
    expect(searchDocumentation('introduction')[0]?.href).toBe('/docs')
  })
})
