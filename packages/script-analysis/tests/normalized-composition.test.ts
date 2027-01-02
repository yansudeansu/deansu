import type { FrameworkAnalysisResult, SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import type { ScriptCompositionResult } from '../src/composition.js'
import { normalizeScriptComposition } from '../src/normalized-composition.js'

const document: SourceDocument = {
  uri: 'file:///application.tsx',
  languageId: 'typescriptreact',
  content: 'const card = <div />',
}

const location = {
  uri: document.uri,
  range: {
    start: { line: 0, column: 0, offset: 0 },
    end: { line: 0, column: 4, offset: 4 },
  },
}

function result(overrides: Partial<FrameworkAnalysisResult> = {}): FrameworkAnalysisResult {
  return {
    documentUri: document.uri,
    status: 'complete',
    diagnostics: [],
    classReferences: [],
    styleBlocks: [],
    ...overrides,
  }
}

function composition(overrides: Partial<ScriptCompositionResult> = {}): ScriptCompositionResult {
  return {
    diagnostics: [],
    importEvidence: {
      moduleImports: [],
      externalStyleReferences: [],
    },
    interpretations: [],
    ...overrides,
  }
}

describe('normalized script composition', () => {
  it('attributes independent markup trees recursively without mutation', () => {
    const leaf = {
      origin: 'authored' as const,
      tagName: 'span',
      location,
      attributes: [],
      children: [],
    }

    const element = {
      ...leaf,
      tagName: 'template',
      children: [leaf],
      templateContent: [leaf],
    }

    const normalized = normalizeScriptComposition(
      document,
      composition({
        interpretations: [
          {
            frameworkId: 'react',
            result: result({ elements: [element] }),
          },
          {
            frameworkId: 'angular',
            result: result({ elements: [element] }),
          },
        ],
      }),
    )

    expect(normalized.elements).toEqual(
      ['react', 'angular'].map((frameworkId) => ({
        ...element,
        frameworkId,
        children: [{ ...leaf, frameworkId }],
        templateContent: [{ ...leaf, frameworkId }],
      })),
    )

    expect(element).not.toHaveProperty('frameworkId')
    expect(leaf).not.toHaveProperty('frameworkId')
    expect(normalized.elements?.[0]).not.toBe(normalized.elements?.[1])
  })

  it('preserves empty template content and absent nested template content', () => {
    const element = {
      origin: 'authored' as const,
      tagName: 'template',
      location,
      attributes: [],
      children: [],
      templateContent: [],
    }

    const normalized = normalizeScriptComposition(
      document,
      composition({
        interpretations: [
          {
            frameworkId: 'angular',
            result: result({ elements: [element] }),
          },
        ],
      }),
    )

    expect(normalized.elements?.[0]?.templateContent).toEqual([])
    expect(normalized.elements?.[0]?.templateContent).not.toBe(element.templateContent)
  })

  it('retains independently attributed class findings', () => {
    const reference = {
      kind: 'static' as const,
      name: 'card',
      location,
    }

    const normalized = normalizeScriptComposition(
      document,
      composition({
        interpretations: [
          {
            frameworkId: 'react',
            result: result({ classReferences: [reference] }),
          },
          {
            frameworkId: 'angular',
            result: result({ classReferences: [reference] }),
          },
        ],
      }),
    )

    expect(normalized.classReferences).toEqual([
      { ...reference, frameworkId: 'react' },
      { ...reference, frameworkId: 'angular' },
    ])
    expect(reference).not.toHaveProperty('frameworkId')
  })

  it('preserves unavailable optional findings', () => {
    const normalized = normalizeScriptComposition(
      document,
      composition({
        interpretations: [{ frameworkId: 'react', result: result() }],
      }),
    )

    expect(normalized.elements).toBeUndefined()
    expect(normalized.applicationEntries).toBeUndefined()
    expect(normalized.componentDeclarations).toBeUndefined()
    expect(normalized.unresolvedDynamicImports).toBeUndefined()
    expect(normalized.moduleImports).toEqual([])
  })

  it('preserves available empty optional findings', () => {
    const normalized = normalizeScriptComposition(
      document,
      composition({
        interpretations: [
          {
            frameworkId: 'react',
            result: result({ elements: [], applicationEntries: [] }),
          },
        ],
      }),
    )

    expect(normalized.elements).toEqual([])
    expect(normalized.applicationEntries).toEqual([])
  })

  it('preserves unresolved dynamic requests without framework attribution', () => {
    const reference = {
      location,
      argumentLocation: location,
    }

    const normalized = normalizeScriptComposition(
      document,
      composition({
        importEvidence: {
          moduleImports: [],
          externalStyleReferences: [],
          unresolvedDynamicImports: [reference],
        },
        interpretations: [
          { frameworkId: 'react', result: result() },
          { frameworkId: 'angular', result: result() },
        ],
      }),
    )

    expect(normalized.unresolvedDynamicImports).toEqual([reference])
    expect(normalized.moduleImports).toEqual([])
    expect(normalized.externalStyleReferences).toEqual([])
    expect(normalized.status).toBe('complete')
  })

  it('retains shared imports without framework attribution', () => {
    const reference = {
      specifier: './child',
      location,
      specifierLocation: location,
    }

    const normalized = normalizeScriptComposition(
      document,
      composition({
        importEvidence: {
          moduleImports: [reference],
          externalStyleReferences: [],
        },
      }),
    )

    expect(normalized.moduleImports).toEqual([reference])
    expect(normalized.status).toBe('complete')
  })

  it('retains successful findings when another interpreter fails', () => {
    const normalized = normalizeScriptComposition(
      document,
      composition({
        interpretations: [
          {
            frameworkId: 'react',
            result: result({
              classReferences: [{ kind: 'static', name: 'card', location }],
            }),
          },
          {
            frameworkId: 'angular',
            result: result({ status: 'failed' }),
          },
        ],
      }),
    )

    expect(normalized.status).toBe('partial')
    expect(normalized.classReferences).toHaveLength(1)
  })

  it('preserves fatal parsing as failed analysis', () => {
    const normalized = normalizeScriptComposition(document, {
      diagnostics: [],
      interpretations: [],
    })

    expect(normalized.status).toBe('failed')
    expect(normalized.moduleImports).toBeUndefined()
    expect(normalized.classReferences).toEqual([])
    expect(normalized.styleBlocks).toEqual([])
  })

  it('does not duplicate shared parser diagnostics', () => {
    const diagnostic = {
      code: 'script-parse-error',
      source: 'script',
      severity: 'error' as const,
      message: 'Recoverable syntax error',
      location,
    }

    const normalized = normalizeScriptComposition(
      document,
      composition({
        diagnostics: [diagnostic],
        interpretations: [
          {
            frameworkId: 'react',
            result: result({
              status: 'partial',
              diagnostics: [diagnostic],
            }),
          },
          {
            frameworkId: 'angular',
            result: result({
              status: 'partial',
              diagnostics: [diagnostic],
            }),
          },
        ],
      }),
    )

    expect(normalized.status).toBe('partial')
    expect(normalized.diagnostics).toEqual([diagnostic])
  })
})
