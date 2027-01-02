import type { FrameworkAnalysisResult, SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import * as parser from '../src/parser.js'
import * as imports from '../src/import-evidence.js'
import { composeScriptAnalysis } from '../src/composition.js'
import type { ScriptInterpreter } from '../src/composition.js'

const document: SourceDocument = {
  uri: 'file:///entry.tsx',
  languageId: 'typescriptreact',
  content: `
import './theme.css'
import Child from './Child'
export const element = <Child />
`,
}

function location(start: number, end: number): SourceLocation {
  function position(offset: number) {
    const lines = document.content.slice(0, offset).split('\n')
    return {
      offset,
      line: lines.length - 1,
      column: lines.at(-1)?.length ?? 0,
    }
  }

  return {
    uri: document.uri,
    range: {
      start: position(start),
      end: position(end),
    },
  }
}

function completeResult(): FrameworkAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'complete',
    diagnostics: [],
    classReferences: [],
    styleBlocks: [],
  }
}

function interpreter(id: string) {
  return {
    id,
    supportedLanguageIds: ['typescriptreact'],
    interpret: vi.fn(() => completeResult()),
  } satisfies ScriptInterpreter
}

describe('script analysis composition', () => {
  it('parses and discovers shared imports once for multiple interpreters', () => {
    const first = interpreter('first')
    const second = interpreter('second')
    const parseSpy = vi.spyOn(parser, 'parseScriptDocument')
    const importSpy = vi.spyOn(imports, 'discoverScriptImportEvidence')

    try {
      const result = composeScriptAnalysis(document, { location }, [first, second])

      expect(parseSpy).toHaveBeenCalledTimes(1)
      expect(importSpy).toHaveBeenCalledTimes(1)
      expect(first.interpret).toHaveBeenCalledTimes(1)
      expect(second.interpret).toHaveBeenCalledTimes(1)
      expect(first.interpret.mock.calls).toEqual(second.interpret.mock.calls)
      expect(result.interpretations.map((entry) => entry.frameworkId)).toEqual(['first', 'second'])
      expect(result.importEvidence?.moduleImports.map((entry) => entry.specifier)).toEqual([
        './Child',
      ])
      expect(
        result.importEvidence?.externalStyleReferences.map((entry) => entry.specifier),
      ).toEqual(['./theme.css'])
    } finally {
      parseSpy.mockRestore()
      importSpy.mockRestore()
    }
  })

  it('does not invoke interpreters for unsupported languages', () => {
    const supported = interpreter('supported')
    const unsupported = {
      ...interpreter('unsupported'),
      supportedLanguageIds: ['typescript'],
    } satisfies ScriptInterpreter

    const result = composeScriptAnalysis(document, { location }, [supported, unsupported])

    expect(supported.interpret).toHaveBeenCalledTimes(1)
    expect(unsupported.interpret).not.toHaveBeenCalled()
    expect(result.interpretations.map((entry) => entry.frameworkId)).toEqual(['supported'])
  })

  it('retains shared imports without a matching framework interpreter', () => {
    const result = composeScriptAnalysis(document, { location }, [])

    expect(result.interpretations).toEqual([])
    expect(result.importEvidence?.moduleImports).toHaveLength(1)
    expect(result.importEvidence?.externalStyleReferences).toHaveLength(1)
  })

  it('isolates interpreter failures without suppressing other findings', () => {
    const broken = interpreter('broken')
    broken.interpret.mockImplementation(() => {
      throw new Error('Interpreter failure')
    })
    const healthy = interpreter('healthy')

    const result = composeScriptAnalysis(document, { location }, [broken, healthy])

    expect(result.interpretations).toHaveLength(2)
    expect(result.interpretations[0]?.result.status).toBe('failed')
    expect(result.interpretations[0]?.result.diagnostics[0]).toMatchObject({
      source: 'broken',
      severity: 'error',
      message: 'Interpreter failure',
    })
    expect(result.interpretations[1]?.result).toEqual(completeResult())
    expect(result.importEvidence?.moduleImports).toHaveLength(1)
  })

  it('does not interpret a fatally invalid syntax tree', () => {
    const framework = interpreter('framework')
    const result = composeScriptAnalysis({ ...document, content: 'const =' }, { location }, [
      framework,
    ])

    expect(framework.interpret).not.toHaveBeenCalled()
    expect(result.interpretations).toEqual([])
    expect(result.importEvidence).toBeUndefined()
    expect(result.diagnostics).toHaveLength(1)
  })

  it('rejects duplicate interpreter identities', () => {
    expect(() =>
      composeScriptAnalysis(document, { location }, [
        interpreter('duplicate'),
        interpreter('duplicate'),
      ]),
    ).toThrow(/duplicate/i)
  })
})
