import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createResourceAcquisitionSession } from '../src/resource-acquisition-session.js'
import { createSourceDocumentIndex } from '../src/source-document-index.js'

describe('Resource acquisition session', () => {
  it('isolates cached acquisition outcomes from uncached resolution modes', async () => {
    const importer: SourceDocument = {
      uri: 'file:///project/index.html',
      languageId: 'html',
      content: '',
    }
    const specifier = 'vendor/styles.css'
    const documents = createSourceDocumentIndex()
    documents.register(importer)

    const acquireResource = vi.fn(async () => ({ kind: 'unsupported' as const }))
    const resolveSpecifier = vi.fn(() => ({ kind: 'missing' as const }))
    const session = createResourceAcquisitionSession({
      documents,
      acquireResource,
      resolveSpecifier,
      isCurrent: () => true,
    })

    await session.acquire(importer, specifier, 'relative-url')

    expect(session.resolve(specifier, importer.uri, 'relative-url')).toEqual({
      kind: 'unsupported',
    })
    expect(resolveSpecifier).not.toHaveBeenCalled()

    expect(session.resolve(specifier, importer.uri, 'module')).toEqual({
      kind: 'missing',
    })
    expect(resolveSpecifier).toHaveBeenNthCalledWith(1, specifier, importer.uri, 'module')

    expect(session.resolve(specifier, importer.uri)).toEqual({ kind: 'missing' })
    expect(resolveSpecifier).toHaveBeenNthCalledWith(2, specifier, importer.uri)
    expect(resolveSpecifier).toHaveBeenCalledTimes(2)
    expect(acquireResource).toHaveBeenCalledTimes(1)
    expect(session.version).toBe(1)
  })
})
