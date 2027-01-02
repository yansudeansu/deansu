import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { parseScriptDocument } from '../src/parser.js'

function createDocument(languageId: SourceDocument['languageId'], content: string): SourceDocument {
  return {
    uri: 'file:///authored-entry',
    languageId,
    content,
  }
}

describe('shared script document parsing', () => {
  it.each([
    ['javascript', 'export const value = 1'],
    ['typescript', 'export const value: number = 1'],
    ['javascriptreact', 'export const View = () => <main />'],
    ['typescriptreact', 'export const View = (): unknown => <main />'],
  ])('parses authored %s documents', (languageId, content) => {
    const result = parseScriptDocument(createDocument(languageId, content))

    expect(result.ast?.type).toBe('File')
    expect(result.ast?.program.sourceType).toBe('module')
    expect(result.ast?.program.body).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it('supports legacy TypeScript parameter decorators', () => {
    const result = parseScriptDocument(
      createDocument(
        'typescript',
        `
import { Component, Inject } from '@angular/core'

@Component({ template: '<main></main>' })
class App {
  constructor(@Inject('CONFIG') config: unknown) {}
}
`,
      ),
    )

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toEqual([])
  })

  it('preserves TypeScript angle-bracket assertions outside TSX', () => {
    const result = parseScriptDocument(createDocument('typescript', 'const value = <number>input'))

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    ['javascript', 'const value: number = 1'],
    ['javascriptreact', 'const value: number = 1'],
    ['javascript', 'const view = <main />'],
    ['typescript', 'const view = <main />'],
  ])('rejects incompatible syntax in %s', (languageId, content) => {
    const result = parseScriptDocument(createDocument(languageId, content))

    expect(result.ast).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'script-parse-failed',
        severity: 'error',
        source: 'script',
      },
    ])
  })

  it('rejects unsupported document languages', () => {
    const result = parseScriptDocument(createDocument('html', '<main />'))

    expect(result.ast).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'script-unsupported-language',
        severity: 'error',
        source: 'script',
      },
    ])
  })

  it('retains authored import and export syntax', () => {
    const content = [
      "import { createApp as mount } from 'vue'",
      "import App from './App.vue'",
      "import './theme.css'",
      "export { helper } from './helper'",
      "mount(App).mount('#app')",
    ].join('\n')

    const result = parseScriptDocument(createDocument('typescript', content))

    expect(result.diagnostics).toEqual([])
    expect(result.ast?.program.body.map(({ type }) => type)).toEqual([
      'ImportDeclaration',
      'ImportDeclaration',
      'ImportDeclaration',
      'ExportNamedDeclaration',
      'ExpressionStatement',
    ])

    const first = result.ast?.program.body[0]

    expect(first?.start).toBe(0)
    expect(first?.end).toBe(content.indexOf('\n'))
  })

  it('retains syntax trees after recoverable errors', () => {
    const result = parseScriptDocument(
      createDocument('javascript', 'const duplicate = 1; const duplicate = 2;'),
    )

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'script-parse-error',
        severity: 'error',
        source: 'script',
      },
    ])
  })

  it.each(['\n', '\r\n', '\r'])(
    'preserves UTF-16 diagnostic positions with line ending %j',
    (lineEnding) => {
      const prefix = 'const label = "😀";'
      const invalid = 'const value = ;'
      const content = prefix + lineEnding + invalid
      const document = createDocument('javascript', content)
      const column = invalid.indexOf(';')
      const offset = prefix.length + lineEnding.length + column

      const result = parseScriptDocument(document)

      expect(result.ast).toBeUndefined()
      expect(result.diagnostics).toMatchObject([
        {
          code: 'script-parse-failed',
          location: {
            uri: document.uri,
            range: {
              start: { line: 1, column, offset },
              end: { line: 1, column, offset },
            },
          },
        },
      ])
    },
  )

  it('does not execute authored application code', () => {
    const result = parseScriptDocument(
      createDocument('javascript', "throw new Error('Application code must not execute')"),
    )

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toEqual([])
  })
})
