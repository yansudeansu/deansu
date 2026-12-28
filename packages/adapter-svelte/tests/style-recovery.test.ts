import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseSvelteDocument } from '../src/parser.js'
import { createSvelteSource } from '../src/source.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }
}

describe('Svelte stylesheet recovery', () => {
  it.each([
    ['scss', '$color: red; .card { color: $color; }'],
    ['sass', '.card\n  color: red'],
    ['custom', 'arbitrary content'],
    ['css', '.card {'],
  ])('preserves markup and original %s stylesheet content', (language, styles) => {
    const document = createDocument(
      `<div class="card" /><style lang="${language}">${styles}</style>`,
    )

    const result = parseSvelteDocument(document)

    expect(result.diagnostics).toEqual([])
    expect(result.root?.fragment.nodes[0]).toMatchObject({
      type: 'RegularElement',
      name: 'div',
    })
    expect(result.root?.css?.content.styles).toBe(styles)
    expect(result.root?.css?.attributes).toMatchObject([
      {
        name: 'lang',
        value: [{ type: 'Text', data: language }],
      },
    ])
  })

  it('preserves authored stylesheet attributes containing greater-than signs', () => {
    const result = parseSvelteDocument(
      createDocument('<style lang="custom" data-value="a>b">content</style>'),
    )

    expect(result.diagnostics).toEqual([])
    expect(result.root?.css?.content.styles).toBe('content')
    expect(result.root?.css?.attributes).toMatchObject([
      { name: 'lang', value: [{ data: 'custom' }] },
      { name: 'data-value', value: [{ data: 'a>b' }] },
    ])
  })

  it.each(['', '\uFEFF', '\uFEFF\uFEFF'])(
    'preserves Unicode, CRLF, and trailing whitespace offsets with prefix %j',
    (prefix) => {
      const styles = '\r\n😀 arbitrary content\r\n'
      const document = createDocument(
        prefix + '<div class="card" />\r\n' + `<style lang="custom">${styles}</style>\r\n`,
      )

      const result = parseSvelteDocument(document)
      const source = createSvelteSource(document)
      const content = result.root?.css?.content

      expect(result.diagnostics).toEqual([])

      if (!content) {
        throw new Error('Expected recovered stylesheet content')
      }

      const location = source.location(content.start, content.end)

      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        styles,
      )
    },
  )

  it.each([
    '<!-- <style>fake</style> -->',
    '<script>const text = "<style>fake</style>"</script>',
    '<div>{"<style>fake</style>"}</div>',
    '<div data-value="<style>fake</style>" />',
    '<div><style>fake</style></div>',
  ])('does not confuse unrelated style-like content with stylesheets: %s', (prefix) => {
    const document = createDocument(prefix + '<style lang="custom">actual content</style>')

    const result = parseSvelteDocument(document)

    expect(result.diagnostics).toEqual([])
    expect(result.root?.css?.content.styles).toBe('actual content')
    expect(result.root?.css?.start).toBe(prefix.length)
  })

  it.each([
    '<div class="card">',
    '<div class="card"><style>.card {</style>',
    '<div /><style>unclosed',
    '<div /><style>.card {</style><span>',
    '<div /><style>.card {</style><style>.other {}</style>',
  ])('does not conceal malformed component structure: %s', (content) => {
    const result = parseSvelteDocument(createDocument(content))

    expect(result.root).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'svelte-parse-error',
        severity: 'error',
        source: 'svelte',
      },
    ])
  })
})
