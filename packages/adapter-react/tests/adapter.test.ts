import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createReactAdapter, reactAdapter } from '../src/index.js'

describe('React adapter', () => {
  it('exposes the framework adapter contract', () => {
    expect(reactAdapter.id).toBe('react')
    expect(reactAdapter.kind).toBe('framework')
    expect(reactAdapter.supportedLanguageIds).toEqual(['javascriptreact', 'typescriptreact'])
  })

  it('creates independent adapter instances', () => {
    const first = createReactAdapter()
    const second = createReactAdapter()

    expect(first).not.toBe(second)
    expect(first).not.toBe(reactAdapter)
    expect(first.id).toBe(second.id)
    expect(first.kind).toBe(second.kind)
    expect(first.supportedLanguageIds).toEqual(second.supportedLanguageIds)
  })

  it('analyzes a JSX document through the public adapter', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.jsx',
      languageId: 'javascriptreact',
      content: 'export function Example() { return <div className="card" /> }',
    }

    const result = await reactAdapter.analyze(document)

    expect(result.documentUri).toBe(document.uri)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])
    expect(result.inlineStyles).toEqual([])
    expect(result.componentReferences).toEqual([])

    expect(result.elements).toMatchObject([
      {
        tagName: 'div',
        origin: 'authored',
        structure: 'template',
        attributes: [{ name: 'className', value: 'card' }],
        children: [],
      },
    ])

    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])

    expect(result.componentDeclarations).toMatchObject([
      { name: 'Example', evidence: { kind: 'inferred' } },
    ])
  })

  it('analyzes TypeScript syntax alongside JSX', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.tsx',
      languageId: 'typescriptreact',
      content: `
interface Props {
  active: boolean
}

export function Example({ active }: Props) {
  return <div className={active ? 'active' : 'inactive'} />
}
`,
    }

    const result = await reactAdapter.analyze(document)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(result.componentDeclarations).toMatchObject([
      { name: 'Example', evidence: { kind: 'inferred' } },
    ])

    expect(result.classReferences).toMatchObject([
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it.each(['javascriptreact', 'typescriptreact'] as const)(
    'returns empty discovery collections for an empty %s document',
    async (languageId) => {
      const document: SourceDocument = {
        uri: 'file:///empty',
        languageId,
        content: '',
      }

      const result = await reactAdapter.analyze(document)

      expect(result).toEqual({
        documentUri: document.uri,
        status: 'complete',
        diagnostics: [],
        elements: [],
        classReferences: [],
        componentDeclarations: [],
        componentReferences: [],
        inlineStyles: [],
        moduleImports: [],
        styleBlocks: [],
        externalStyleReferences: [],
      })
    },
  )

  it('rejects unsupported document languages', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.ts',
      languageId: 'typescript',
      content: 'export const value = 1',
    }

    const result = await reactAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'react-unsupported-language',
          severity: 'error',
          message: 'Unsupported language: typescript',
          source: 'react',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('does not execute application code during analysis', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.jsx',
      languageId: 'javascriptreact',
      content: `
throw new Error('Application code must not execute')

export function Example() {
  throw new Error('Component code must not execute')
  return <div className="available" />
}
`,
    }

    const result = await reactAdapter.analyze(document)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'available' }])

    expect(result.componentDeclarations).toMatchObject([
      { name: 'Example', evidence: { kind: 'inferred' } },
    ])
  })

  it('does not retain discovery findings between document analyses', async () => {
    const adapter = createReactAdapter()

    const first = await adapter.analyze({
      uri: 'file:///First.jsx',
      languageId: 'javascriptreact',
      content: 'export const First = () => <div className="first" />',
    })

    const second = await adapter.analyze({
      uri: 'file:///Second.jsx',
      languageId: 'javascriptreact',
      content: 'export const Second = () => <span className="second" />',
    })

    expect(first.status).toBe('complete')
    expect(second.status).toBe('complete')

    expect(first.classReferences).toMatchObject([{ kind: 'static', name: 'first' }])

    expect(second.classReferences).toMatchObject([{ kind: 'static', name: 'second' }])

    expect(first.componentDeclarations).toMatchObject([{ name: 'First' }])
    expect(second.componentDeclarations).toMatchObject([{ name: 'Second' }])

    expect(first.elements).toMatchObject([{ tagName: 'div' }])
    expect(second.elements).toMatchObject([{ tagName: 'span' }])
  })
})
