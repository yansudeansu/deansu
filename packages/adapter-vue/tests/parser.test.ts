import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseVueDocument } from '../src/parser.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  }
}

describe('parseVueDocument', () => {
  it('parses a Vue single-file component', () => {
    const document = createDocument(
      '<template><MyCard class="card" /></template><style>.card {}</style>',
    )

    const result = parseVueDocument(document)

    expect(result.diagnostics).toEqual([])
    expect(result.descriptor?.template?.content).toBe('<MyCard class="card" />')
    expect(result.descriptor?.styles[0]?.content).toBe('.card {}')
  })

  it('preserves original embedded stylesheet offsets', () => {
    const document = createDocument(
      '<template><div /></template>\r\n<style>\r\n.card {}\r\n</style>',
    )

    const result = parseVueDocument(document)
    const block = result.descriptor?.styles[0]

    expect(block).toBeDefined()
    expect(document.content.slice(block?.loc.start.offset, block?.loc.end.offset)).toBe(
      '\r\n.card {}\r\n',
    )
  })

  it('preserves empty style blocks', () => {
    const result = parseVueDocument(createDocument('<template><div /></template><style></style>'))

    expect(result.diagnostics).toEqual([])
    expect(result.descriptor?.styles).toHaveLength(1)
    expect(result.descriptor?.styles[0]?.content).toBe('')
  })

  it('preserves arbitrary styling languages and external specifiers', () => {
    const result = parseVueDocument(
      createDocument(
        '<template><div /></template><style lang="custom" src="./theme.custom?inline" />',
      ),
    )

    expect(result.diagnostics).toEqual([])
    expect(result.descriptor?.styles[0]).toMatchObject({
      lang: 'custom',
      src: './theme.custom?inline',
    })
  })

  it('retains recoverable markup and original diagnostic locations', () => {
    const result = parseVueDocument(createDocument('<template><div class="card"></template>'))

    expect(result.descriptor?.template?.content).toBe('<div class="card">')
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'vue-parse-error',
        severity: 'error',
        source: 'vue',
        location: {
          uri: 'file:///Example.vue',
          range: {
            start: { line: 0, column: 10, offset: 10 },
            end: { line: 0, column: 10, offset: 10 },
          },
        },
      }),
    )
  })

  it('supports script-only components without executing scripts', () => {
    const result = parseVueDocument(
      createDocument('<script setup>throw new Error("Do not execute")</script>'),
    )

    expect(result.diagnostics).toEqual([])
    expect(result.descriptor?.template).toBeNull()
  })

  it('reports invalid empty components without inventing a location', () => {
    const result = parseVueDocument(createDocument(''))

    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]).toMatchObject({
      code: 'vue-parse-error',
      severity: 'error',
    })
    expect(result.diagnostics[0]).not.toHaveProperty('location')
  })
})
