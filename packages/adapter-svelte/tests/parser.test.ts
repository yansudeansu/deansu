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

describe('parseSvelteDocument', () => {
  it('parses a Svelte component using the modern AST', () => {
    const result = parseSvelteDocument(
      createDocument('<Card class="card" /><style>.card {}</style>'),
    )

    expect(result.diagnostics).toEqual([])
    expect(result.root?.type).toBe('Root')
    expect(result.root?.fragment.nodes[0]).toMatchObject({
      type: 'Component',
      name: 'Card',
    })
    expect(result.root?.css?.content.styles).toBe('.card {}')
  })

  it.each(['', '\uFEFF', '\uFEFF\uFEFF'])(
    'preserves embedded stylesheet offsets with prefix %j',
    (prefix) => {
      const document = createDocument(
        prefix + '<div>😀</div>\r\n<style>\r\n.card {}\r\n</style>\r\n',
      )
      const result = parseSvelteDocument(document)
      const source = createSvelteSource(document)
      const content = result.root?.css?.content

      expect(result.diagnostics).toEqual([])

      if (!content) {
        throw new Error('Expected embedded stylesheet content')
      }

      const location = source.location(content.start, content.end)

      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        '\r\n.card {}\r\n',
      )
    },
  )

  it('preserves empty embedded stylesheets', () => {
    const result = parseSvelteDocument(createDocument('<style></style>'))

    expect(result.diagnostics).toEqual([])
    expect(result.root?.css?.content.styles).toBe('')
  })

  it('parses TypeScript without executing component scripts', () => {
    const result = parseSvelteDocument(
      createDocument(
        '<script lang="ts">const message: string = "Do not execute"; throw new Error(message)</script>',
      ),
    )

    expect(result.diagnostics).toEqual([])
    expect(result.root?.instance?.content.type).toBe('Program')
  })

  it('accepts empty components', () => {
    const result = parseSvelteDocument(createDocument(''))

    expect(result.diagnostics).toEqual([])
    expect(result.root?.fragment.nodes).toEqual([])
  })

  it.each(['', '\uFEFF'])(
    'reports malformed markup at its authored location with prefix %j',
    (prefix) => {
      const result = parseSvelteDocument(createDocument(prefix + '<div class="card">'))

      expect(result.root).toBeUndefined()
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]).toMatchObject({
        code: 'svelte-parse-error',
        severity: 'error',
        source: 'svelte',
        location: {
          uri: 'file:///Example.svelte',
          range: {
            start: { offset: prefix.length },
            end: { offset: prefix.length + 1 },
          },
        },
      })
    },
  )
})
