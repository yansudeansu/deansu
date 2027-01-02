import { createAngularScriptInterpreter } from '../src/index.js'
import type { SourceDocument } from '@deansu/contracts'
import { discoverScriptImportEvidence, parseScriptDocument } from '@deansu/script-analysis'
import { createAngularSource } from '../src/source.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as parser from '../src/parser.js'
import { interpretAngularDocument } from '../src/document-analysis.js'
import { analyzeAngularDocument } from '../src/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///authored-component',
  languageId: 'typescript',
  content: `
import { Component } from '@angular/core'
import './theme.css'

@Component({
  template: '<article class="card"></article>',
  styleUrl: './card.css'
})
class Card {}
`,
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Angular script interpretation', () => {
  it('preserves standalone analysis findings', async () => {
    const expected = await analyzeAngularDocument(document)
    const parsed = parseScriptDocument(document)
    const actual = interpretAngularDocument(document, parsed)

    expect(expected.status).toBe('complete')
    expect(expected.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(actual).toEqual(expected)
  })

  it('interprets an existing syntax tree without invoking the framework parser', () => {
    const parsed = parseScriptDocument(document)
    const spy = vi.spyOn(parser, 'parseAngularDocument')

    const result = interpretAngularDocument(document, parsed)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('Angular shared import evidence', () => {
  it('reuses supplied import evidence without changing findings', () => {
    const parsed = parseScriptDocument(document)

    if (!parsed.ast) {
      throw new Error('Expected parsed script')
    }

    const expected = interpretAngularDocument(document, parsed)
    const imports = discoverScriptImportEvidence(parsed.ast, createAngularSource(document))

    const result = interpretAngularDocument(document, parsed, imports)

    expect(result).toEqual(expected)
    expect(result.moduleImports).toBe(imports.moduleImports)
    expect(imports.externalStyleReferences).toHaveLength(1)
    expect(imports.externalStyleReferences[0]?.specifier).toBe('./theme.css')
  })
})

describe('Angular framework-only interpretation', () => {
  it('excludes shared imports while retaining framework findings', () => {
    const parsed = parseScriptDocument(document)
    const standalone = interpretAngularDocument(document, parsed)
    const result = interpretAngularDocument(document, parsed, undefined, false)

    expect(result.status).toBe('complete')
    expect(result.moduleImports).toBeUndefined()
    expect(result.externalStyleReferences?.map((reference) => reference.specifier)).toEqual([
      './card.css',
    ])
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

describe('Angular public script interpreter', () => {
  it('exposes an independent framework interpreter factory', () => {
    const first = createAngularScriptInterpreter()
    const second = createAngularScriptInterpreter()

    expect(first).not.toBe(second)
    expect(first.id).toBe('angular')
    expect(first.supportedLanguageIds).toContain(document.languageId)

    const result = first.interpret(document, parseScriptDocument(document))

    expect(result.status).toBe('complete')
    expect(result.moduleImports).toBeUndefined()
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
  })
})
