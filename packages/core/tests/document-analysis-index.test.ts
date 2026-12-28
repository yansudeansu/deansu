import type { FrameworkAdapter, SourceDocument, StylingAdapter } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'

import { createDocumentAnalysisIndex } from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const cssDocument = {
  uri: 'file:///styles.css',
  languageId: 'css',
  content: 'button',
} satisfies SourceDocument

const htmlDocument = {
  uri: 'file:///index.html',
  languageId: 'html',
  content: 'button',
} satisfies SourceDocument

function createStylingAdapter() {
  return {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css', 'scss'],
    analyze: vi.fn(createStylingResult),
  } satisfies StylingAdapter
}

function createFrameworkAdapter() {
  return {
    id: 'test-html',
    kind: 'framework',
    supportedLanguageIds: ['html'],
    analyze: vi.fn(createFrameworkResult),
  } satisfies FrameworkAdapter
}

describe('createDocumentAnalysisIndex', () => {
  it('creates an empty analysis index', () => {
    const index = createDocumentAnalysisIndex()

    expect(index.size).toBe(0)
    expect(index.list()).toEqual([])
    expect(index.listStyleRules()).toEqual([])
    expect(index.get(cssDocument.uri)).toBeUndefined()
    expect(index.has(cssDocument.uri)).toBe(false)
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
  })

  it('exposes immutable query-only views of the underlying indexes', () => {
    const index = createDocumentAnalysisIndex()

    expect(Object.isFrozen(index.classIndex)).toBe(true)
    expect(Object.isFrozen(index.customPropertyIndex)).toBe(true)

    expect(index.classIndex).not.toHaveProperty('register')
    expect(index.classIndex).not.toHaveProperty('remove')
    expect(index.customPropertyIndex).not.toHaveProperty('register')
    expect(index.customPropertyIndex).not.toHaveProperty('remove')
  })

  it('analyzes and indexes a new styling document', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    const update = await index.update(cssDocument, adapter)

    expect(update.kind).toBe('updated')
    expect(adapter.analyze).toHaveBeenCalledExactlyOnceWith(cssDocument)

    expect(index.size).toBe(1)
    expect(index.has(cssDocument.uri)).toBe(true)

    expect(index.get(cssDocument.uri)).toMatchObject({
      document: cssDocument,
      adapterId: adapter.id,
      kind: 'styling',
    })

    expect(index.list()).toEqual([index.get(cssDocument.uri)])
    expect(index.listStyleRules()).toEqual(createStylingResult(cssDocument).rules)

    expect(index.classIndex.size).toBe(1)
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)

    expect(index.customPropertyIndex.size).toBe(1)
    expect(index.customPropertyIndex.findDefinitions('--button')).toHaveLength(1)
    expect(index.customPropertyIndex.findReferences('--button-dependency')).toHaveLength(1)
  })

  it('analyzes framework documents and exposes cross-document class relationships', async () => {
    const index = createDocumentAnalysisIndex()

    await index.update(cssDocument, createStylingAdapter())
    await index.update(htmlDocument, createFrameworkAdapter())

    const [reference] = index.classIndex.findReferences('button')

    if (!reference) {
      throw new Error('Expected a class reference')
    }

    expect(index.size).toBe(2)
    expect(index.classIndex.size).toBe(2)
    expect(index.customPropertyIndex.size).toBe(1)
    expect(index.listStyleRules()).toHaveLength(1)

    expect(index.classIndex.findRelationshipsForReference(reference)).toMatchObject([
      {
        definition: { name: 'button' },
        reference: { name: 'button' },
        evidence: { kind: 'source' },
      },
    ])
  })

  it('invalidates cached analyses when document provenance changes', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()
    const provenance = {
      origin: 'workspace' as const,
      packageName: '@example/theme',
      packageRootUri: 'file:///project/packages/theme',
    }

    await index.update(cssDocument, adapter)

    const acquired = { ...cssDocument, provenance }

    expect((await index.update(acquired, adapter)).kind).toBe('updated')
    expect(index.get(cssDocument.uri)?.document.provenance).toEqual(provenance)

    expect((await index.update({ ...acquired, provenance: { ...provenance } }, adapter)).kind).toBe(
      'unchanged',
    )

    expect((await index.update(cssDocument, adapter)).kind).toBe('updated')
    expect(index.get(cssDocument.uri)?.document.provenance).toBeUndefined()
    expect(adapter.analyze).toHaveBeenCalledTimes(3)
  })

  it('reuses unchanged document analyses and indexed findings', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    await index.update(cssDocument, adapter)

    const previous = index.get(cssDocument.uri)
    const previousClasses = index.classIndex.get(cssDocument.uri)
    const previousProperties = index.customPropertyIndex.get(cssDocument.uri)

    const update = await index.update({ ...cssDocument }, adapter)

    expect(update).toEqual({
      kind: 'unchanged',
      analysis: previous,
    })

    expect(adapter.analyze).toHaveBeenCalledTimes(1)
    expect(index.get(cssDocument.uri)).toBe(previous)
    expect(index.classIndex.get(cssDocument.uri)).toBe(previousClasses)
    expect(index.customPropertyIndex.get(cssDocument.uri)).toBe(previousProperties)
  })

  it('reanalyzes only modified documents and removes stale findings', async () => {
    const index = createDocumentAnalysisIndex()
    const styling = createStylingAdapter()
    const framework = createFrameworkAdapter()

    await index.update(cssDocument, styling)
    await index.update(htmlDocument, framework)

    const unchanged = index.get(htmlDocument.uri)
    const previous = index.get(cssDocument.uri)
    const unchangedClasses = index.classIndex.get(htmlDocument.uri)

    const replacement = {
      ...cssDocument,
      content: 'card',
    }

    const update = await index.update(replacement, styling)

    expect(update.kind).toBe('updated')
    expect(styling.analyze).toHaveBeenCalledTimes(2)
    expect(framework.analyze).toHaveBeenCalledTimes(1)

    expect(index.get(htmlDocument.uri)).toBe(unchanged)
    expect(index.classIndex.get(htmlDocument.uri)).toBe(unchangedClasses)
    expect(index.get(cssDocument.uri)).not.toBe(previous)

    expect(previous?.document.content).toBe('button')

    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)

    expect(index.customPropertyIndex.findDefinitions('--button')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--card')).toHaveLength(1)
    expect(index.customPropertyIndex.findReferences('--button-dependency')).toEqual([])
    expect(index.customPropertyIndex.findReferences('--card-dependency')).toHaveLength(1)

    const [reference] = index.classIndex.findReferences('button')

    if (!reference) {
      throw new Error('Expected the unchanged class reference')
    }

    expect(index.classIndex.findRelationshipsForReference(reference)).toEqual([])
  })

  it('reanalyzes documents when their language changes', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    await index.update(cssDocument, adapter)

    const replacement = {
      ...cssDocument,
      languageId: 'scss',
    }

    const update = await index.update(replacement, adapter)

    expect(update.kind).toBe('updated')
    expect(adapter.analyze).toHaveBeenCalledTimes(2)
    expect(index.get(cssDocument.uri)?.document.languageId).toBe('scss')
  })

  it('reanalyzes documents when the adapter instance changes', async () => {
    const index = createDocumentAnalysisIndex()
    const first = createStylingAdapter()
    const second = createStylingAdapter()

    await index.update(cssDocument, first)

    const update = await index.update(cssDocument, second)

    expect(update.kind).toBe('updated')
    expect(first.analyze).toHaveBeenCalledTimes(1)
    expect(second.analyze).toHaveBeenCalledTimes(1)
    expect(index.size).toBe(1)
  })

  it('preserves reliable findings from partial analyses', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    adapter.analyze.mockImplementation((document) => createStylingResult(document, 'partial'))

    await index.update(cssDocument, adapter)

    expect(index.get(cssDocument.uri)?.result.status).toBe('partial')
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--button')).toHaveLength(1)
    expect(index.listStyleRules()).toHaveLength(1)

    const update = await index.update(cssDocument, adapter)

    expect(update.kind).toBe('unchanged')
    expect(adapter.analyze).toHaveBeenCalledTimes(1)
  })

  it('removes stale findings after failure and retries failed analyses', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    await index.update(cssDocument, adapter)

    const replacement = {
      ...cssDocument,
      content: 'card',
    }

    adapter.analyze.mockImplementationOnce((document) => createStylingResult(document, 'failed'))

    await index.update(replacement, adapter)

    expect(index.get(cssDocument.uri)?.result.status).toBe('failed')
    expect(index.size).toBe(1)
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
    expect(index.listStyleRules()).toEqual([])

    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('card')).toEqual([])

    expect(index.customPropertyIndex.findDefinitions('--button')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--card')).toEqual([])

    const update = await index.update(replacement, adapter)

    expect(update.kind).toBe('updated')
    expect(adapter.analyze).toHaveBeenCalledTimes(3)
    expect(index.get(cssDocument.uri)?.result.status).toBe('complete')
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--card')).toHaveLength(1)
  })

  it('removes custom property findings when subsequent analysis does not provide them', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    await index.update(cssDocument, adapter)

    adapter.analyze.mockImplementationOnce((document) =>
      createStylingResult(document, 'complete', false),
    )

    await index.update({ ...cssDocument, content: 'card' }, adapter)

    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
    expect(index.customPropertyIndex.has(cssDocument.uri)).toBe(false)
    expect(index.customPropertyIndex.findDefinitions('--button')).toEqual([])
    expect(index.customPropertyIndex.findReferences('--button-dependency')).toEqual([])
  })

  it('replaces findings when a document changes adapter category', async () => {
    const index = createDocumentAnalysisIndex()
    const styling = createStylingAdapter()
    const framework = createFrameworkAdapter()

    await index.update(cssDocument, styling)

    const replacement = {
      ...cssDocument,
      languageId: 'html',
    }

    await index.update(replacement, framework)

    expect(index.size).toBe(1)
    expect(index.get(cssDocument.uri)?.kind).toBe('framework')
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findReferences('button')).toHaveLength(1)
    expect(index.customPropertyIndex.size).toBe(0)
    expect(index.listStyleRules()).toEqual([])

    await index.update(cssDocument, styling)

    expect(index.get(cssDocument.uri)?.kind).toBe('styling')
    expect(index.classIndex.findReferences('button')).toEqual([])
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--button')).toHaveLength(1)
  })

  it('removes documents and their associated findings', async () => {
    const index = createDocumentAnalysisIndex()

    await index.update(cssDocument, createStylingAdapter())
    await index.update(htmlDocument, createFrameworkAdapter())

    expect(index.remove(cssDocument.uri)).toBe(true)
    expect(index.remove(cssDocument.uri)).toBe(false)

    expect(index.size).toBe(1)
    expect(index.get(cssDocument.uri)).toBeUndefined()
    expect(index.has(cssDocument.uri)).toBe(false)
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findReferences('button')).toHaveLength(1)
    expect(index.customPropertyIndex.size).toBe(0)
    expect(index.listStyleRules()).toEqual([])

    expect(index.remove(htmlDocument.uri)).toBe(true)
    expect(index.size).toBe(0)
    expect(index.classIndex.size).toBe(0)
  })

  it('preserves document order and independent list snapshots', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createStylingAdapter()

    await index.update(cssDocument, adapter)
    await index.update(htmlDocument, createFrameworkAdapter())

    const previous = index.list()

    await index.update({ ...cssDocument, content: 'card' }, adapter)

    expect(index.list().map(({ document }) => document.uri)).toEqual([
      cssDocument.uri,
      htmlDocument.uri,
    ])

    expect(previous[0]?.document.content).toBe('button')

    index.remove(cssDocument.uri)
    await index.update(cssDocument, adapter)

    expect(index.list().map(({ document }) => document.uri)).toEqual([
      htmlDocument.uri,
      cssDocument.uri,
    ])
  })

  it('maintains independent analysis index instances', async () => {
    const first = createDocumentAnalysisIndex()
    const second = createDocumentAnalysisIndex()

    await first.update(cssDocument, createStylingAdapter())

    expect(first.size).toBe(1)
    expect(second.size).toBe(0)
    expect(second.classIndex.size).toBe(0)
    expect(second.customPropertyIndex.size).toBe(0)
  })
})
