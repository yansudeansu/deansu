import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'
import { parseReactDocument } from '../src/parser.js'

function createDocument(
  content: string,
  languageId: SourceDocument['languageId'] = 'javascriptreact',
): SourceDocument {
  return {
    uri: 'file:///Example',
    languageId,
    content,
  }
}

describe('React document parsing', () => {
  it('parses JSX using the authored source document', () => {
    const document = createDocument('const element = <div className="card" />')
    const result = parseReactDocument(document)

    expect(result.ast?.type).toBe('File')
    expect(result.ast?.program.sourceType).toBe('module')
    expect(result.ast?.program.body).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it('parses TypeScript declarations alongside JSX', () => {
    const document = createDocument(
      `
interface Props {
  title: string
}

const Example = ({ title }: Props) => <h1>{title}</h1>
`,
      'typescriptreact',
    )

    const result = parseReactDocument(document)

    expect(result.ast?.program.body.map(({ type }) => type)).toEqual([
      'TSInterfaceDeclaration',
      'VariableDeclaration',
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('does not enable TypeScript syntax for JSX documents', () => {
    const document = createDocument('const value: number = 1')
    const result = parseReactDocument(document)

    expect(result.ast).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'react-parse-failed',
        severity: 'error',
        source: 'react',
      },
    ])
  })

  it('rejects unsupported languages before parsing', () => {
    const document = createDocument('const element = <div />', 'javascript')
    const result = parseReactDocument(document)

    expect(result).toEqual({
      diagnostics: [
        {
          code: 'react-unsupported-language',
          severity: 'error',
          message: 'Unsupported language: javascript',
          source: 'react',
        },
      ],
    })
  })

  it('retains the syntax tree for recoverable JSX errors', () => {
    const document = createDocument('const element = <div></span>')
    const result = parseReactDocument(document)

    expect(result.ast?.type).toBe('File')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'react-parse-error',
        severity: 'error',
        source: 'react',
        location: { uri: document.uri },
      },
    ])

    expect(result.diagnostics[0]?.message.length).toBeGreaterThan(0)
  })

  it('reports fatal syntax errors without returning a syntax tree', () => {
    const document = createDocument('const element = <div')
    const result = parseReactDocument(document)

    expect(result.ast).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'react-parse-failed',
        severity: 'error',
        source: 'react',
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
      const content = `${prefix}${lineEnding}${invalid}`
      const document = createDocument(content)
      const result = parseReactDocument(document)

      const column = invalid.indexOf(';')
      const offset = prefix.length + lineEnding.length + column

      expect(result.ast).toBeUndefined()

      expect(result.diagnostics).toMatchObject([
        {
          code: 'react-parse-failed',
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
    const result = parseReactDocument(document)

    const offset = content.lastIndexOf(';')

    expect(result.ast).toBeUndefined()

    expect(result.diagnostics).toMatchObject([
      {
        code: 'react-parse-failed',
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

describe('React parser diagnostic integration', () => {
  it('retains available findings after a recoverable parse error', async () => {
    const document = createDocument('export const Example = () => <div className="card"></span>')

    const parsed = parseReactDocument(document)
    const result = await reactAdapter.analyze(document)

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(parsed.diagnostics)

    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])

    expect(result.elements).toMatchObject([{ tagName: 'div', structure: 'template' }])
  })

  it('returns a failed analysis after a fatal parse error', async () => {
    const document = createDocument('export const Example = () => <div')
    const parsed = parseReactDocument(document)
    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: parsed.diagnostics,
      classReferences: [],
      styleBlocks: [],
    })

    expect(result.diagnostics).toHaveLength(1)
  })
})
