import type { StylingAdapter, StylingAnalysisResult } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'

import { createDocumentAnalysisIndex } from '../src/index.js'
import { createStylingResult } from './fixtures/document-analysis.js'

const button = {
  uri: 'file:///styles.css',
  languageId: 'css',
  content: 'button',
}

const card = {
  ...button,
  content: 'card',
}

const link = {
  ...button,
  content: 'link',
}

function createAdapter() {
  return {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: vi.fn<StylingAdapter['analyze']>(createStylingResult),
  } satisfies StylingAdapter
}

describe('Document analysis concurrency', () => {
  it('prevents older analyses from overwriting newer completed updates', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()
    const first = Promise.withResolvers<StylingAnalysisResult>()
    const second = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => first.promise)
    adapter.analyze.mockImplementationOnce(() => second.promise)

    const older = index.update(button, adapter)
    const newer = index.update(card, adapter)

    second.resolve(createStylingResult(card))

    expect(await newer).toMatchObject({ kind: 'updated' })

    const committed = index.get(button.uri)

    first.resolve(createStylingResult(button))

    expect(await older).toEqual({ kind: 'superseded' })
    expect(index.get(button.uri)).toBe(committed)
    expect(index.get(button.uri)?.document.content).toBe('card')

    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)

    expect(index.customPropertyIndex.findDefinitions('--button')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--card')).toHaveLength(1)
  })

  it('does not commit superseded analyses while a newer update remains pending', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()

    await index.update(button, adapter)

    const committed = index.get(button.uri)
    const first = Promise.withResolvers<StylingAnalysisResult>()
    const second = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => first.promise)
    adapter.analyze.mockImplementationOnce(() => second.promise)

    const older = index.update(card, adapter)
    const newer = index.update(link, adapter)

    expect(index.get(button.uri)).toBe(committed)

    first.resolve(createStylingResult(card))

    expect(await older).toEqual({ kind: 'superseded' })
    expect(index.get(button.uri)).toBe(committed)
    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)

    second.resolve(createStylingResult(link))

    expect(await newer).toMatchObject({ kind: 'updated' })
    expect(index.get(button.uri)?.document.content).toBe('link')
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('link')).toHaveLength(1)
  })

  it('allows different documents to be analyzed independently', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()
    const first = Promise.withResolvers<StylingAnalysisResult>()
    const second = Promise.withResolvers<StylingAnalysisResult>()

    const other = {
      ...card,
      uri: 'file:///other.css',
    }

    adapter.analyze.mockImplementationOnce(() => first.promise)
    adapter.analyze.mockImplementationOnce(() => second.promise)

    const firstUpdate = index.update(button, adapter)
    const secondUpdate = index.update(other, adapter)

    second.resolve(createStylingResult(other))

    expect(await secondUpdate).toMatchObject({ kind: 'updated' })
    expect(index.size).toBe(1)
    expect(index.has(button.uri)).toBe(false)
    expect(index.has(other.uri)).toBe(true)

    first.resolve(createStylingResult(button))

    expect(await firstUpdate).toMatchObject({ kind: 'updated' })
    expect(index.size).toBe(2)
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
  })

  it('cancels a pending analysis when an uncommitted document is removed', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()
    const deferred = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => deferred.promise)

    const update = index.update(button, adapter)

    expect(index.has(button.uri)).toBe(false)
    expect(index.remove(button.uri)).toBe(true)
    expect(index.remove(button.uri)).toBe(false)

    deferred.resolve(createStylingResult(button))

    expect(await update).toEqual({ kind: 'superseded' })
    expect(index.size).toBe(0)
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
  })

  it('removes committed findings and cancels pending replacements', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()

    await index.update(button, adapter)

    const deferred = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => deferred.promise)

    const update = index.update(card, adapter)

    expect(index.remove(button.uri)).toBe(true)
    expect(index.size).toBe(0)
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)

    deferred.resolve(createStylingResult(card))

    expect(await update).toEqual({ kind: 'superseded' })
    expect(index.get(button.uri)).toBeUndefined()
    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--card')).toEqual([])
  })

  it('cancels pending modifications when the committed document is restored', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()

    await index.update(button, adapter)

    const committed = index.get(button.uri)
    const deferred = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => deferred.promise)

    const replacement = index.update(card, adapter)
    const restored = await index.update(button, adapter)

    expect(restored).toEqual({
      kind: 'unchanged',
      analysis: committed,
    })

    expect(adapter.analyze).toHaveBeenCalledTimes(2)

    deferred.resolve(createStylingResult(card))

    expect(await replacement).toEqual({ kind: 'superseded' })
    expect(index.get(button.uri)).toBe(committed)
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.classIndex.findDefinitions('card')).toEqual([])
  })

  it('analyzes immutable source snapshots even when the caller modifies its input', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()
    const deferred = Promise.withResolvers<undefined>()

    adapter.analyze.mockImplementationOnce((document) =>
      deferred.promise.then(() => createStylingResult(document)),
    )

    const mutableDocument = { ...button }

    const update = index.update(mutableDocument, adapter)

    mutableDocument.uri = 'file:///modified.css'
    mutableDocument.languageId = 'html'
    mutableDocument.content = 'modified'

    deferred.resolve(undefined)

    expect(await update).toMatchObject({ kind: 'updated' })

    const analysis = index.get(button.uri)

    expect(analysis?.document).toEqual(button)
    expect(Object.isFrozen(analysis?.document)).toBe(true)
    expect(index.has(mutableDocument.uri)).toBe(false)
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.classIndex.findDefinitions('modified')).toEqual([])
  })

  it('ignores failures from superseded asynchronous analyses', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()
    const deferred = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => deferred.promise)

    const older = index.update(button, adapter)

    await index.update(card, adapter)

    const committed = index.get(button.uri)

    deferred.reject(new Error('Outdated analysis failed'))

    expect(await older).toEqual({ kind: 'superseded' })
    expect(index.get(button.uri)).toBe(committed)
    expect(index.get(button.uri)?.result.status).toBe('complete')
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--card')).toHaveLength(1)
  })

  it('does not resurrect removed analyses after a document is registered again', async () => {
    const index = createDocumentAnalysisIndex()
    const adapter = createAdapter()
    const deferred = Promise.withResolvers<StylingAnalysisResult>()

    adapter.analyze.mockImplementationOnce(() => deferred.promise)

    const older = index.update(button, adapter)

    expect(index.remove(button.uri)).toBe(true)

    await index.update(card, adapter)

    const committed = index.get(button.uri)

    deferred.resolve(createStylingResult(button))

    expect(await older).toEqual({ kind: 'superseded' })
    expect(index.get(button.uri)).toBe(committed)
    expect(index.size).toBe(1)
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
  })
})
