import type { SourceDocument, StylingAdapter } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createContextualStyleCache } from '../src/contextual-style-cache.js'
import { createStylingResult } from './fixtures/document-analysis.js'

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

function createAdapter() {
  return {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css', 'scss'],
    analyze: vi.fn((document: SourceDocument) => createStylingResult(document)),
  } satisfies StylingAdapter
}

describe('Contextual styling analysis cache', () => {
  it('reuses analysis for unchanged documents and adapter instances', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()

    const first = await cache.analyze(stylesheet, adapter)
    const second = await cache.analyze({ ...stylesheet }, adapter)

    expect(second).toBe(first)
    expect(adapter.analyze).toHaveBeenCalledTimes(1)
  })

  it('distinguishes adapter instances with identical identifiers', async () => {
    const cache = createContextualStyleCache()
    const firstAdapter = createAdapter()
    const secondAdapter = createAdapter()

    const first = await cache.analyze(stylesheet, firstAdapter)
    const second = await cache.analyze(stylesheet, secondAdapter)

    expect(firstAdapter.id).toBe(secondAdapter.id)
    expect(firstAdapter.analyze).toHaveBeenCalledTimes(1)
    expect(secondAdapter.analyze).toHaveBeenCalledTimes(1)
    expect(second).not.toBe(first)
  })

  it('reanalyzes modified source content', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()

    const first = await cache.analyze(stylesheet, adapter)
    const modified = { ...stylesheet, content: 'badge' }
    const second = await cache.analyze(modified, adapter)

    expect(second).not.toBe(first)
    expect(adapter.analyze).toHaveBeenCalledTimes(2)
    expect(adapter.analyze).toHaveBeenLastCalledWith(modified)
  })

  it('reanalyzes documents when their language changes', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()

    const first = await cache.analyze(stylesheet, adapter)
    const modified = { ...stylesheet, languageId: 'scss' }
    const second = await cache.analyze(modified, adapter)

    expect(second).not.toBe(first)
    expect(adapter.analyze).toHaveBeenCalledTimes(2)
    expect(adapter.analyze).toHaveBeenLastCalledWith(modified)
  })

  it('keeps documents with different URIs independent', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()
    const other = { ...stylesheet, uri: 'file:///project/other.css' }

    const first = await cache.analyze(stylesheet, adapter)
    const second = await cache.analyze(other, adapter)

    expect(first.documentUri).toBe(stylesheet.uri)
    expect(second.documentUri).toBe(other.uri)
    expect(adapter.analyze).toHaveBeenCalledTimes(2)
    expect(await cache.analyze(stylesheet, adapter)).toBe(first)
  })

  it('shares pending analysis between concurrent requests', async () => {
    const cache = createContextualStyleCache()
    const deferred = Promise.withResolvers<ReturnType<typeof createStylingResult>>()

    const adapter = {
      ...createAdapter(),
      analyze: vi.fn(() => deferred.promise),
    } satisfies StylingAdapter

    const first = cache.analyze(stylesheet, adapter)
    const second = cache.analyze(stylesheet, adapter)

    expect(second).toBe(first)
    expect(adapter.analyze).toHaveBeenCalledTimes(1)

    deferred.resolve(createStylingResult(stylesheet))

    expect(await first).toBe(await second)
  })

  it('captures immutable source snapshots before adapter execution', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()
    const document = { ...stylesheet }

    const pending = cache.analyze(document, adapter)

    document.content = 'badge'

    const result = await pending
    const captured = adapter.analyze.mock.calls[0]?.[0]

    expect(captured?.content).toBe('card')
    expect(Object.isFrozen(captured)).toBe(true)
    expect(Object.isFrozen(document)).toBe(false)
    expect(Object.isFrozen(result)).toBe(true)

    await cache.analyze(document, adapter)

    expect(adapter.analyze).toHaveBeenCalledTimes(2)
  })

  it('shares failed results within the same cache lifetime', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()

    adapter.analyze.mockImplementation(() => {
      throw new Error('Unable to analyze stylesheet')
    })

    const first = await cache.analyze(stylesheet, adapter)
    const second = await cache.analyze(stylesheet, adapter)

    expect(first.status).toBe('failed')
    expect(first.diagnostics[0]?.code).toBe('core-adapter-failed')
    expect(second).toBe(first)
    expect(adapter.analyze).toHaveBeenCalledTimes(1)
  })

  it('retries failed analysis in a new cache lifetime', async () => {
    const adapter = createAdapter()

    adapter.analyze.mockImplementationOnce(() => {
      throw new Error('Temporary analysis failure')
    })

    const first = await createContextualStyleCache().analyze(stylesheet, adapter)

    const second = await createContextualStyleCache().analyze(stylesheet, adapter)

    expect(first.status).toBe('failed')
    expect(second.status).toBe('complete')
    expect(adapter.analyze).toHaveBeenCalledTimes(2)
  })

  it('does not replace newer cached analysis when older work finishes', async () => {
    const cache = createContextualStyleCache()
    const deferred = Promise.withResolvers<ReturnType<typeof createStylingResult>>()

    const adapter = {
      ...createAdapter(),
      analyze: vi.fn((document: SourceDocument) => Promise.resolve(createStylingResult(document))),
    } satisfies StylingAdapter

    adapter.analyze.mockImplementationOnce(() => deferred.promise)

    const older = cache.analyze(stylesheet, adapter)
    const modified = { ...stylesheet, content: 'badge' }
    const newer = await cache.analyze(modified, adapter)

    deferred.resolve(createStylingResult(stylesheet))
    await older

    expect(await cache.analyze(modified, adapter)).toBe(newer)
    expect(adapter.analyze).toHaveBeenCalledTimes(2)
  })
})

describe('Contextual styling provenance', () => {
  it('invalidates cached analysis when document provenance changes', async () => {
    const cache = createContextualStyleCache()
    const adapter = createAdapter()

    const acquired = {
      ...stylesheet,
      provenance: {
        origin: 'dependency' as const,
        packageName: 'shared',
        packageRootUri: 'file:///project/',
      },
    }

    const first = await cache.analyze(stylesheet, adapter)
    const second = await cache.analyze(acquired, adapter)
    const third = await cache.analyze(
      {
        ...acquired,
        provenance: { ...acquired.provenance },
      },
      adapter,
    )
    const fourth = await cache.analyze(stylesheet, adapter)

    expect(second).not.toBe(first)
    expect(third).toBe(second)
    expect(fourth).not.toBe(second)
    expect(adapter.analyze).toHaveBeenCalledTimes(3)
  })
})
