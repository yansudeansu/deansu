import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import {
  createSourceDocumentIndex,
  resolveResource,
  type ResourceSpecifierResolver,
  type StylesheetSpecifierResolver,
} from '../src/index.js'

const importerUri = 'file:///project/src/App.vue'

const stylesheet: SourceDocument = {
  uri: 'file:///project/styles/theme.scss',
  languageId: 'scss',
  content: '$primary: blue;',
}

describe('resolveResource', () => {
  it('resolves a resource from the supplied document provider', () => {
    const provider = createSourceDocumentIndex()
    provider.register(stylesheet)

    const resolveSpecifier = vi.fn(() => stylesheet.uri)
    const result = resolveResource('../styles/theme.scss', importerUri, provider, resolveSpecifier)

    expect(result).toEqual({
      kind: 'resolved',
      document: stylesheet,
    })

    expect(resolveSpecifier).toHaveBeenCalledExactlyOnceWith('../styles/theme.scss', importerUri)
  })

  it('preserves the original document snapshot and language identifier', () => {
    const provider = createSourceDocumentIndex()
    provider.register(stylesheet)

    const result = resolveResource(
      '../styles/theme.scss',
      importerUri,
      provider,
      () => stylesheet.uri,
    )

    expect(result.kind).toBe('resolved')

    if (result.kind === 'resolved') {
      expect(result.document).toBe(provider.get(stylesheet.uri))
      expect(result.document.languageId).toBe('scss')
    }
  })

  it('reports missing resources', () => {
    const provider = createSourceDocumentIndex()

    expect(
      resolveResource('../styles/theme.scss', importerUri, provider, () => stylesheet.uri),
    ).toEqual({
      kind: 'missing',
      uri: stylesheet.uri,
    })
  })

  it('reports resources excluded by the document provider', () => {
    const provider = {
      get: vi.fn(() => undefined),
      list: vi.fn(() => []),
      isExcluded: vi.fn(() => true),
    }

    expect(
      resolveResource('../styles/theme.scss', importerUri, provider, () => stylesheet.uri),
    ).toEqual({
      kind: 'excluded',
      uri: stylesheet.uri,
    })

    expect(provider.isExcluded).toHaveBeenCalledExactlyOnceWith(stylesheet.uri)
  })

  it('reports missing resources when the provider does not exclude them', () => {
    const provider = {
      get: vi.fn(() => undefined),
      list: vi.fn(() => []),
      isExcluded: vi.fn(() => false),
    }

    expect(
      resolveResource('../styles/theme.scss', importerUri, provider, () => stylesheet.uri),
    ).toEqual({
      kind: 'missing',
      uri: stylesheet.uri,
    })
  })

  it('prioritizes available documents over exclusion metadata', () => {
    const provider = {
      get: vi.fn(() => stylesheet),
      list: vi.fn(() => [stylesheet]),
      isExcluded: vi.fn(() => true),
    }

    expect(
      resolveResource('../styles/theme.scss', importerUri, provider, () => stylesheet.uri),
    ).toEqual({
      kind: 'resolved',
      document: stylesheet,
    })

    expect(provider.isExcluded).not.toHaveBeenCalled()
  })

  it('does not query the provider for unsupported references', () => {
    const provider = {
      get: vi.fn(() => undefined),
      list: vi.fn(() => []),
    }

    expect(
      resolveResource('https://example.com/styles.css', importerUri, provider, () => undefined),
    ).toEqual({
      kind: 'unsupported',
    })

    expect(provider.get).not.toHaveBeenCalled()
    expect(provider.list).not.toHaveBeenCalled()
  })

  it('queries only the resolved document URI', () => {
    const provider = {
      get: vi.fn(() => stylesheet),
      list: vi.fn(() => [stylesheet]),
    }

    resolveResource('../styles/theme.scss', importerUri, provider, () => stylesheet.uri)

    expect(provider.get).toHaveBeenCalledExactlyOnceWith(stylesheet.uri)
    expect(provider.list).not.toHaveBeenCalled()
  })

  it('preserves exact document URI matching', () => {
    const provider = createSourceDocumentIndex()
    provider.register(stylesheet)

    const uri = 'file:///project/styles/Theme.scss'

    expect(resolveResource('../styles/Theme.scss', importerUri, provider, () => uri)).toEqual({
      kind: 'missing',
      uri,
    })
  })

  it('reflects document availability after registration and removal', () => {
    const provider = createSourceDocumentIndex()

    const resolve = () =>
      resolveResource('../styles/theme.scss', importerUri, provider, () => stylesheet.uri)

    expect(resolve().kind).toBe('missing')

    provider.register(stylesheet)

    expect(resolve().kind).toBe('resolved')

    provider.remove(stylesheet.uri)

    expect(resolve().kind).toBe('missing')
  })

  it('supports virtual documents', () => {
    const provider = createSourceDocumentIndex()
    const document = {
      ...stylesheet,
      uri: 'playground:///styles/theme.scss',
    }

    provider.register(document)

    expect(
      resolveResource('./styles/theme.scss', 'playground:///App.vue', provider, () => document.uri),
    ).toEqual({
      kind: 'resolved',
      document,
    })
  })

  it('preserves compatibility with stylesheet specifier resolvers', () => {
    expectTypeOf<StylesheetSpecifierResolver>().toEqualTypeOf<ResourceSpecifierResolver>()
  })
})
