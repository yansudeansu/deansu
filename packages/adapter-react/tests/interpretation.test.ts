import { createReactScriptInterpreter } from '../src/index.js'
import type { SourceDocument } from '@deansu/contracts'
import { discoverScriptImportEvidence, parseScriptDocument } from '@deansu/script-analysis'
import { createReactSource } from '../src/source.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as parser from '../src/parser.js'
import { interpretReactDocument } from '../src/adapter.js'
import { createReactAdapter } from '../src/adapter.js'

const document: SourceDocument = {
  uri: 'file:///authored-component',
  languageId: 'typescriptreact',
  content: `
import './theme.css'
import Child from './Child'

export function Card() {
  return <article className="card"><Child /></article>
}
`,
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('React script interpretation', () => {
  it('preserves standalone analysis findings', async () => {
    const expected = await createReactAdapter().analyze(document)
    const parsed = parseScriptDocument(document)
    const actual = interpretReactDocument(document, parsed)

    expect(expected.status).toBe('complete')
    expect(expected.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(actual).toEqual(expected)
  })

  it('interprets an existing syntax tree without invoking the framework parser', () => {
    const parsed = parseScriptDocument(document)
    const spy = vi.spyOn(parser, 'parseReactDocument')

    const result = interpretReactDocument(document, parsed)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('React shared import evidence', () => {
  it('reuses supplied import evidence without changing findings', () => {
    const parsed = parseScriptDocument(document)

    if (!parsed.ast) {
      throw new Error('Expected parsed script')
    }

    const expected = interpretReactDocument(document, parsed)
    const imports = discoverScriptImportEvidence(parsed.ast, createReactSource(document))

    const result = interpretReactDocument(document, parsed, imports)

    expect(result).toEqual(expected)
    expect(result.moduleImports).toBe(imports.moduleImports)
    expect(imports.externalStyleReferences).toHaveLength(1)
    expect(imports.externalStyleReferences[0]?.specifier).toBe('./theme.css')
  })
})

describe('React framework-only interpretation', () => {
  it('excludes shared imports while retaining framework findings', () => {
    const parsed = parseScriptDocument(document)
    const standalone = interpretReactDocument(document, parsed)
    const result = interpretReactDocument(document, parsed, undefined, false)

    expect(result.status).toBe('complete')
    expect(result.moduleImports).toBeUndefined()
    expect(result.externalStyleReferences?.map((reference) => reference.specifier)).toEqual([])
    expect(result.classReferences).toEqual(standalone.classReferences)
    expect(result.elements).toEqual(standalone.elements)
    expect(result.componentDeclarations).toEqual(standalone.componentDeclarations)
    expect(result.componentReferences).toEqual(standalone.componentReferences)
    expect(result.inlineStyles).toEqual(standalone.inlineStyles)
    expect(result.styleBlocks).toEqual(standalone.styleBlocks)
    expect(result.externalTemplateReferences).toEqual(standalone.externalTemplateReferences)
    expect(result.diagnostics).toEqual(standalone.diagnostics)
  })
})

describe('React public script interpreter', () => {
  it('exposes an independent framework interpreter factory', () => {
    const first = createReactScriptInterpreter()
    const second = createReactScriptInterpreter()

    expect(first).not.toBe(second)
    expect(first.id).toBe('react')
    expect(first.supportedLanguageIds).toContain(document.languageId)

    const result = first.interpret(document, parseScriptDocument(document))

    expect(result.status).toBe('complete')
    expect(result.moduleImports).toBeUndefined()
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
  })
})
