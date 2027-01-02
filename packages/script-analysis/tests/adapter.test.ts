import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createScriptAdapter } from '../src/adapter.js'
import type { ScriptInterpreter } from '../src/composition.js'

const document: SourceDocument = {
  uri: 'file:///application.tsx',
  languageId: 'typescriptreact',
  content: "import './theme.css'\nconst card = <div />",
}

function interpreter(id: string): ScriptInterpreter {
  return {
    id,
    supportedLanguageIds: ['typescriptreact'],
    interpret: vi.fn<ScriptInterpreter['interpret']>((source) => ({
      documentUri: source.uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [
        {
          kind: 'static',
          name: 'card',
          location: {
            uri: source.uri,
            range: {
              start: { line: 2, column: 6, offset: 27 },
              end: { line: 2, column: 10, offset: 31 },
            },
          },
        },
      ],
      styleBlocks: [],
    })),
  }
}

describe('composed script adapter', () => {
  it('preserves zero-based source positions across line endings', async () => {
    for (const newline of ['\n', '\r\n', '\r']) {
      const prefix = `// 😀${newline}`
      const content = `${prefix}import './theme.css'`

      const result = await createScriptAdapter([]).analyze({
        ...document,
        content,
      })

      expect(result.externalStyleReferences).toHaveLength(1)
      expect(result.externalStyleReferences?.[0]?.location.range.start).toEqual({
        line: 1,
        column: 0,
        offset: prefix.length,
      })
    }
  })

  it('exposes a standard framework adapter', () => {
    const adapter = createScriptAdapter([])

    expect(adapter.id).toBe('script')
    expect(adapter.kind).toBe('framework')
    expect(adapter.supportedLanguageIds).toEqual([
      'javascript',
      'typescript',
      'javascriptreact',
      'typescriptreact',
    ])
  })

  it('retains independently attributed framework findings', async () => {
    const react = interpreter('react')
    const angular = interpreter('angular')
    const adapter = createScriptAdapter([react, angular])

    const result = await adapter.analyze(document)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toEqual([
      expect.objectContaining({ name: 'card', frameworkId: 'react' }),
      expect.objectContaining({ name: 'card', frameworkId: 'angular' }),
    ])
    expect(result.externalStyleReferences).toEqual([
      expect.objectContaining({ specifier: './theme.css' }),
    ])
    expect(result.externalStyleReferences?.[0]).not.toHaveProperty('frameworkId')

    expect(react.interpret).toHaveBeenCalledTimes(1)
    expect(angular.interpret).toHaveBeenCalledTimes(1)
  })

  it('retains shared evidence without framework interpreters', async () => {
    const result = await createScriptAdapter([]).analyze(document)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)
  })

  it('rejects duplicate interpreter identities at construction', () => {
    expect(() => createScriptAdapter([interpreter('react'), interpreter('react')])).toThrow()
  })

  it('retains its configured interpreter collection', async () => {
    const interpreters = [interpreter('react')]
    const adapter = createScriptAdapter(interpreters)

    interpreters.push(interpreter('angular'))

    const result = await adapter.analyze(document)

    expect(result.classReferences).toEqual([expect.objectContaining({ frameworkId: 'react' })])
  })

  it('does not retain findings from previously analyzed documents', async () => {
    const adapter = createScriptAdapter([])

    const first = await adapter.analyze(document)
    const second = await adapter.analyze({
      ...document,
      content: 'const value = 1',
    })

    expect(first.externalStyleReferences).toHaveLength(1)
    expect(second.externalStyleReferences).toEqual([])
  })
})
