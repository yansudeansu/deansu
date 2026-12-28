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

  it('discovers project configuration documentation', () => {
    expect(searchDocumentation('project configuration')[0]).toMatchObject({
      title: 'Project configuration',
      group: 'Getting started',
      href: '/docs/configuration',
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
      title: 'Project configuration',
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

  it.each([
    { query: 'React JSX TSX', href: '/docs/frameworks/react' },
    { query: 'React className', href: '/docs/frameworks/react/elements' },
    { query: 'React component declarations', href: '/docs/frameworks/react/components' },
    { query: 'React inline styles', href: '/docs/frameworks/react/styles' },
    { query: 'React CSS Modules', href: '/docs/frameworks/react/resources' },
  ])('discovers React documentation: $query', ({ query, href }) => {
    expect(searchDocumentation(query)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          group: '@deansu/adapter-react',
          href,
        }),
      ]),
    )
  })

  it.each([
    { query: 'Angular TypeScript', href: '/docs/frameworks/angular' },
    { query: 'Angular ngClass', href: '/docs/frameworks/angular/elements' },
    { query: 'Angular component metadata', href: '/docs/frameworks/angular/components' },
    { query: 'Angular embedded stylesheets', href: '/docs/frameworks/angular/styles' },
    { query: 'Angular view encapsulation', href: '/docs/frameworks/angular/styles' },
    { query: 'ViewEncapsulation', href: '/docs/frameworks/angular/styles' },
    { query: 'analyzeAngularStyleBoundaries', href: '/docs/frameworks/angular/styles' },
    { query: '::ng-deep', href: '/docs/frameworks/angular/styles' },
    { query: 'Angular external templates', href: '/docs/frameworks/angular/resources' },
  ])('discovers Angular documentation: $query', ({ query, href }) => {
    expect(searchDocumentation(query)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          group: '@deansu/adapter-angular',
          href,
        }),
      ]),
    )
  })

  it.each([
    { query: 'Svelte class directives', href: '/docs/frameworks/svelte/templates' },
    { query: 'Svelte attribute spreads', href: '/docs/frameworks/svelte/templates' },
    { query: 'Svelte stylesheet imports', href: '/docs/frameworks/svelte/styles' },
    { query: 'Svelte global blocks', href: '/docs/frameworks/svelte/boundaries' },
    { query: 'svelteSelectorArgumentPseudos', href: '/docs/frameworks/svelte/boundaries' },
  ])('discovers Svelte documentation: $query', ({ query, href }) => {
    expect(searchDocumentation(query)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          group: '@deansu/adapter-svelte',
          href,
        }),
      ]),
    )
  })

  it.each([
    { query: 'Vue class bindings', href: '/docs/frameworks/vue/templates' },
    { query: 'Vue dynamic attributes', href: '/docs/frameworks/vue/templates' },
    { query: 'v-bind', href: '/docs/frameworks/vue/templates' },
    { query: 'Vue component references', href: '/docs/frameworks/vue/templates' },
    { query: 'Vue component ownership', href: '/docs/frameworks/vue/styles' },
    { query: 'Vue external templates', href: '/docs/frameworks/vue/resources' },
  ])('discovers Vue documentation: $query', ({ query, href }) => {
    expect(searchDocumentation(query)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          group: '@deansu/adapter-vue',
          href,
        }),
      ]),
    )
  })

  it('searches the Markdown body', () => {
    expect(searchDocumentation('one-based line')[0]?.title).toBe('Reading analysis results')
  })

  it('matches terms across different metadata fields', () => {
    expect(searchDocumentation('class usages refactoring')[0]?.title).toBe('Finding class usages')
  })

  it('includes multiple matching articles', () => {
    const titles = searchDocumentation('--json').map((result) => result.title)

    expect(titles).toContain('Command-line interface')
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

  it('distinguishes package-specific file size queries', () => {
    expect(searchDocumentation('CLI file size limit')[0]?.title).toBe('Command-line interface')
    expect(searchDocumentation('Node.js file size limit')[0]?.title).toBe(
      'Individual source loading',
    )
  })

  it('includes both CLI and filesystem documentation for file size limits', () => {
    const titles = searchDocumentation('file size limit').map((result) => result.title)

    expect(titles).toContain('Command-line interface')
    expect(titles).toContain('Project configuration')
    expect(titles).toContain('Individual source loading')
  })
})
