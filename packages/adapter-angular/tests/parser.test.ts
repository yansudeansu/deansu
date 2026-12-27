import * as babel from '@babel/parser'
import type { SourceDocument } from '@deansu/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseAngularDocument } from '../src/parser.js'

vi.mock('@babel/parser', async (importOriginal) => {
  const actual = await importOriginal<typeof babel>()

  return {
    ...actual,
    parse: vi.fn(actual.parse),
  }
})

afterEach(() => {
  vi.mocked(babel.parse).mockReset()
})

function createDocument(
  content: string,
  languageId: SourceDocument['languageId'] = 'typescript',
): SourceDocument {
  return {
    uri: 'file:///card.component.ts',
    languageId,
    content,
  }
}

describe('Angular component source parsing', () => {
  describe('unexpected parser failures', () => {
    it.each([
      ['missing position', new Error('Parser failure')],
      ['non-numeric position', Object.assign(new Error('Parser failure'), { pos: '1' })],
      ['fractional position', Object.assign(new Error('Parser failure'), { pos: 0.5 })],
      ['negative position', Object.assign(new Error('Parser failure'), { pos: -1 })],
      ['out-of-bounds position', Object.assign(new Error('Parser failure'), { pos: 1000 })],
      ['NaN position', Object.assign(new Error('Parser failure'), { pos: Number.NaN })],
      [
        'infinite position',
        Object.assign(new Error('Parser failure'), { pos: Number.POSITIVE_INFINITY }),
      ],
      ['non-Error exception', 'Parser failure'],
    ])('reports %s without inventing a source location', (_label, error) => {
      vi.mocked(babel.parse).mockImplementationOnce(() => {
        throw error
      })

      const result = parseAngularDocument(createDocument('class CardComponent {}'))

      expect(result).toEqual({
        diagnostics: [
          {
            code: 'angular-parse-failed',
            severity: 'error',
            message: 'Parser failure',
            source: 'angular',
          },
        ],
      })
    })
  })

  it('parses decorated TypeScript component declarations', () => {
    const document = createDocument(`
import { Component } from '@angular/core'

@Component({
  selector: 'app-card',
  template: '<div class="card"></div>',
})
export class CardComponent {}
`)

    const result = parseAngularDocument(document)

    expect(result.ast?.type).toBe('File')
    expect(result.ast?.program.sourceType).toBe('module')
    expect(result.ast?.program.body.map(({ type }) => type)).toEqual([
      'ImportDeclaration',
      'ExportNamedDeclaration',
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('parses aliased and namespace decorator imports', () => {
    const document = createDocument(`
import { Component as NgComponent } from '@angular/core'
import * as ng from '@angular/core'

@NgComponent({ template: '<div></div>' })
class FirstComponent {}

@ng.Component({ templateUrl: './second.html' })
class SecondComponent {}
`)

    const result = parseAngularDocument(document)

    expect(result.ast?.program.body.map(({ type }) => type)).toEqual([
      'ImportDeclaration',
      'ImportDeclaration',
      'ClassDeclaration',
      'ClassDeclaration',
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('parses legacy constructor parameter decorators', () => {
    const document = createDocument(`
import { Component, Inject, Optional } from '@angular/core'

@Component({ template: '<div></div>' })
class CardComponent {
  constructor(
    @Inject('CONFIG') @Optional()
    private readonly config: unknown,
  ) {}
}
`)

    const result = parseAngularDocument(document)

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toEqual([])
  })

  it('parses ordinary TypeScript without component declarations', () => {
    const document = createDocument(`
interface Card {
  title: string
}

export const card: Card = { title: 'Example' }
`)

    const result = parseAngularDocument(document)

    expect(result.ast?.program.body.map(({ type }) => type)).toEqual([
      'TSInterfaceDeclaration',
      'ExportNamedDeclaration',
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('parses application expressions without executing them', () => {
    const document = createDocument(`
import { Component } from '@angular/core'

@Component({
  template: createTemplate(),
  styles: loadStyles(),
})
class CardComponent {}

throw new Error('Application code must not execute')
`)

    const result = parseAngularDocument(document)

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toEqual([])
  })

  it.each(['javascript', 'typescriptreact', 'html', 'vue'])(
    'rejects unsupported language %s before parsing',
    (languageId) => {
      const result = parseAngularDocument(createDocument('class CardComponent {}', languageId))

      expect(result).toEqual({
        diagnostics: [
          {
            code: 'angular-unsupported-language',
            severity: 'error',
            message: 'Unsupported language: ' + languageId,
            source: 'angular',
          },
        ],
      })
    },
  )

  it('retains the syntax tree for recoverable declaration errors', () => {
    const document = createDocument(`
const duplicate = 1
const duplicate = 2
class CardComponent {}
`)

    const result = parseAngularDocument(document)

    expect(result.ast?.type).toBe('File')
    expect(result.ast?.program.body).toHaveLength(3)
    expect(result.diagnostics).toMatchObject([
      {
        code: 'angular-parse-error',
        severity: 'error',
        source: 'angular',
        location: { uri: document.uri },
      },
    ])

    expect(result.diagnostics[0]?.message.length).toBeGreaterThan(0)
  })

  it('reports fatal syntax errors without returning a syntax tree', () => {
    const document = createDocument('@Component({ template:')
    const result = parseAngularDocument(document)

    expect(result.ast).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'angular-parse-failed',
        severity: 'error',
        source: 'angular',
        location: { uri: document.uri },
      },
    ])

    expect(result.diagnostics[0]?.message.length).toBeGreaterThan(0)
  })

  it.each(['\n', '\r\n', '\r'])(
    'preserves diagnostic offsets with line ending %j',
    (lineEnding) => {
      const prefix = 'const label = "😀";'
      const invalid = 'const value = ;'
      const content = prefix + lineEnding + invalid
      const document = createDocument(content)
      const result = parseAngularDocument(document)

      const column = invalid.indexOf(';')
      const offset = prefix.length + lineEnding.length + column

      expect(result.ast).toBeUndefined()
      expect(result.diagnostics).toMatchObject([
        {
          code: 'angular-parse-failed',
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

  it('preserves UTF-16 diagnostic columns after astral characters', () => {
    const content = 'const label = "😀"; const value = ;'
    const document = createDocument(content)
    const result = parseAngularDocument(document)
    const offset = content.lastIndexOf(';')

    expect(result.ast).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'angular-parse-failed',
        location: {
          uri: document.uri,
          range: {
            start: { line: 0, column: offset, offset },
            end: { line: 0, column: offset, offset },
          },
        },
      },
    ])
  })
})
