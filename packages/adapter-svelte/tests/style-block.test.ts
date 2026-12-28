import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseSvelteDocument } from '../src/parser.js'
import { createSvelteSource } from '../src/source.js'
import { discoverStyles } from '../src/style-block.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }
}

function analyzeStyles(content: string) {
  const document = createDocument(content)
  const source = createSvelteSource(document)
  const result = parseSvelteDocument(document)

  expect(result.diagnostics).toEqual([])

  if (!result.root) {
    throw new Error('Expected a parsed Svelte component')
  }

  return discoverStyles(result.root, source)
}

describe('discoverStyles', () => {
  it('returns no stylesheets for components without styles', () => {
    expect(analyzeStyles('<div class="card" />')).toEqual([])
  })

  it('discovers component-scoped CSS by default', () => {
    const content = '<div class="card" /><style>.card {}</style>'
    const source = createSvelteSource(createDocument(content))

    expect(analyzeStyles(content)).toEqual([
      {
        languageId: 'css',
        location: source.location(content.indexOf('.card'), content.indexOf('</style>')),
        component: source.component,
        scopes: [
          {
            kind: 'component',
            owner: source.component,
          },
        ],
      },
    ])
  })

  it.each([
    ['css', '.card {}', 'css'],
    ['CSS', '.card {}', 'css'],
    ['scss', '$color: red; .card { color: $color; }', 'scss'],
    ['SCSS', '$color: red;', 'scss'],
    ['sass', '.card\n  color: red', 'sass'],
    ['less', '@color: red; .card { color: @color; }', 'less'],
    ['custom', 'arbitrary content', 'custom'],
    ['', '.card {}', 'css'],
  ])('preserves styling language %j', (language, styles, expected) => {
    const content = `<style lang="${language}">${styles}</style>`
    const blocks = analyzeStyles(content)

    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.languageId).toBe(expected)
  })

  it('defaults to CSS for a valueless language attribute', () => {
    expect(analyzeStyles('<style lang>.card {}</style>')[0]?.languageId).toBe('css')
  })

  it('preserves empty embedded stylesheets', () => {
    const blocks = analyzeStyles('<style></style>')

    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.location.range.start.offset).toBe(7)
    expect(blocks[0]?.location.range.end.offset).toBe(7)
  })

  it.each([
    '.card {}',
    ':global(.theme) {}',
    '.card :global(.icon) {}',
    ':global { .external {} }',
  ])('preserves the enclosing component scope for %s', (styles) => {
    const content = `<style>${styles}</style>`
    const source = createSvelteSource(createDocument(content))

    expect(analyzeStyles(content)[0]?.scopes).toEqual([
      {
        kind: 'component',
        owner: source.component,
      },
    ])
  })

  it('preserves original recovered content and component ownership', () => {
    const styles = '\r\n😀 arbitrary content\r\n'
    const content = '\uFEFF<div class="card" />\r\n' + `<style lang="custom">${styles}</style>\r\n`

    const blocks = analyzeStyles(content)
    const block = blocks[0]

    if (!block) {
      throw new Error('Expected an embedded stylesheet')
    }

    expect(content.slice(block.location.range.start.offset, block.location.range.end.offset)).toBe(
      styles,
    )

    expect(block.component?.range.start.offset).toBe(0)
    expect(block.component?.range.end.offset).toBe(content.length)
    expect(block.scopes).toEqual([
      {
        kind: 'component',
        owner: block.component,
      },
    ])
    expect(block.mappedContent).toBeUndefined()
  })
})
