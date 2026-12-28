import type { DocumentProvider, SourceDocument } from '@deansu/contracts'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { createSourceDocumentIndex } from '../src/index.js'

const button: SourceDocument = {
  uri: 'file:///src/button.css',
  languageId: 'css',
  content: '.button { color: red; }',
}

const theme: SourceDocument = {
  uri: 'file:///src/theme.scss',
  languageId: 'scss',
  content: '$primary: blue;',
}

describe('createSourceDocumentIndex', () => {
  it('provides read-only access through the document provider contract', () => {
    const index = createSourceDocumentIndex()
    const provider: DocumentProvider = index

    expectTypeOf(index).toExtend<DocumentProvider>()

    index.register(button)

    expect(provider.get(button.uri)).toEqual(button)
    expect(provider.list()).toEqual([button])

    index.remove(button.uri)

    expect(provider.get(button.uri)).toBeUndefined()
    expect(provider.list()).toEqual([])
  })

  it('creates an empty index', () => {
    const index = createSourceDocumentIndex()

    expect(index.size).toBe(0)
    expect(index.list()).toEqual([])
  })

  it('registers and retrieves a document by URI', () => {
    const index = createSourceDocumentIndex()

    index.register(button)

    expect(index.get(button.uri)).toEqual(button)
    expect(index.has(button.uri)).toBe(true)
    expect(index.size).toBe(1)
  })

  it('returns undefined for an unregistered document', () => {
    const index = createSourceDocumentIndex()

    expect(index.get(button.uri)).toBeUndefined()
    expect(index.has(button.uri)).toBe(false)
  })

  it('replaces an existing document without increasing the size', () => {
    const index = createSourceDocumentIndex()

    const replacement: SourceDocument = {
      ...button,
      content: '.button { color: blue; }',
    }

    index.register(button)
    index.register(replacement)

    expect(index.get(button.uri)).toEqual(replacement)
    expect(index.size).toBe(1)
  })

  it('removes a registered document', () => {
    const index = createSourceDocumentIndex()

    index.register(button)

    expect(index.remove(button.uri)).toBe(true)
    expect(index.get(button.uri)).toBeUndefined()
    expect(index.has(button.uri)).toBe(false)
    expect(index.size).toBe(0)
    expect(index.list()).toEqual([])
  })

  it('returns false when removing an unregistered document', () => {
    const index = createSourceDocumentIndex()

    expect(index.remove(button.uri)).toBe(false)
    expect(index.size).toBe(0)
  })

  it('preserves document insertion order', () => {
    const index = createSourceDocumentIndex()

    index.register(button)
    index.register(theme)

    expect(index.list()).toEqual([button, theme])
  })

  it('preserves insertion order when replacing a document', () => {
    const index = createSourceDocumentIndex()

    const replacement: SourceDocument = {
      ...button,
      content: '.button { color: green; }',
    }

    index.register(button)
    index.register(theme)
    index.register(replacement)

    expect(index.list()).toEqual([replacement, theme])
  })

  it('matches document URIs exactly', () => {
    const index = createSourceDocumentIndex()

    const secondDocument: SourceDocument = {
      ...button,
      uri: 'file:///src/Button.css',
    }

    index.register(button)
    index.register(secondDocument)

    expect(index.get(button.uri)).toEqual(button)
    expect(index.get(secondDocument.uri)).toEqual(secondDocument)
    expect(index.size).toBe(2)
  })

  it('protects registered documents from external mutations', () => {
    const index = createSourceDocumentIndex()
    const mutableDocument = { ...button }

    index.register(mutableDocument)

    mutableDocument.content = 'modified content'
    mutableDocument.uri = 'file:///modified.css'

    expect(index.get(button.uri)).toEqual(button)
    expect(index.has(mutableDocument.uri)).toBe(false)
    expect(Object.isFrozen(index.get(button.uri))).toBe(true)
  })

  it('preserves immutable package provenance', () => {
    const index = createSourceDocumentIndex()
    const provenance = {
      origin: 'dependency' as const,
      packageName: 'theme',
      packageRootUri: 'file:///project/node_modules/theme',
    }

    index.register({ ...button, provenance })

    provenance.packageName = 'modified'

    expect(index.get(button.uri)?.provenance).toEqual({
      origin: 'dependency',
      packageName: 'theme',
      packageRootUri: 'file:///project/node_modules/theme',
    })

    expect(Object.isFrozen(index.get(button.uri)?.provenance)).toBe(true)

    index.register(button)

    expect(index.get(button.uri)).toEqual(button)
  })

  it('returns an independent list snapshot', () => {
    const index = createSourceDocumentIndex()

    index.register(button)

    const snapshot = index.list()

    index.register(theme)

    expect(snapshot).toEqual([button])
    expect(index.list()).toEqual([button, theme])
  })

  it('creates independent index instances', () => {
    const first = createSourceDocumentIndex()
    const second = createSourceDocumentIndex()

    first.register(button)

    expect(first.size).toBe(1)
    expect(second.size).toBe(0)
    expect(second.has(button.uri)).toBe(false)
  })

  it('preserves remaining documents and appends re-registered documents', () => {
    const index = createSourceDocumentIndex()

    index.register(button)
    index.register(theme)
    index.remove(button.uri)

    expect(index.list()).toEqual([theme])
    expect(index.size).toBe(1)

    index.register(button)

    expect(index.list()).toEqual([theme, button])
    expect(index.size).toBe(2)
  })

  it('supports empty documents with non-file URIs', () => {
    const index = createSourceDocumentIndex()

    const document: SourceDocument = {
      uri: 'untitled:Untitled-1',
      languageId: 'css',
      content: '',
    }

    index.register(document)

    expect(index.get(document.uri)).toEqual(document)
    expect(index.size).toBe(1)
  })

  it('preserves previous snapshots when replacing a document', () => {
    const index = createSourceDocumentIndex()

    index.register(button)

    const snapshot = index.get(button.uri)

    const replacement: SourceDocument = {
      ...button,
      languageId: 'scss',
      content: '$primary: blue;',
    }

    index.register(replacement)

    expect(snapshot).toEqual(button)
    expect(index.get(button.uri)).toEqual(replacement)
  })
})
