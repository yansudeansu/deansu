import type {
  EmbeddedStyleBlock,
  ExternalStyleReference,
  FrameworkAdapter,
  SourceDocument,
  StyleScope,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/adapter-registry.js'
import { collectComponentStyleBoundaries } from '../src/component-style-boundaries.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from '../src/external-style-analysis.js'
import type { ImportedStyleAnalysis } from '../src/imported-style-analysis.js'
import { createSourceLocationResolver } from '../src/source.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///project/Card.tsx',
  languageId: 'typescriptreact',
  content: ' '.repeat(100),
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/card.css',
  languageId: 'css',
  content: '.card {}',
}

const resolve = createSourceLocationResolver(document)
const component = resolve(0, 100)
const scopes: readonly StyleScope[] = [{ kind: 'global' }]
const result = createStylingResult(stylesheet)

function createFixture(composed = true) {
  const first = vi.fn(() => ({ boundaries: [], scopeAttributes: [] }))
  const second = vi.fn(() => ({ boundaries: [], scopeAttributes: [] }))

  const lookup = vi.fn((frameworkId: string) => {
    switch (frameworkId) {
      case 'first':
        return { analyzeStyleBoundaries: first }
      case 'second':
        return { analyzeStyleBoundaries: second }
      default:
        return undefined
    }
  })

  const adapter: FrameworkAdapter = {
    id: composed ? 'script' : 'first',
    kind: 'framework',
    supportedLanguageIds: ['typescriptreact'],
    analyze: createFrameworkResult,
    ...(composed ? { getFrameworkCapabilities: lookup } : { analyzeStyleBoundaries: first }),
  }

  const analysis: DocumentAnalysis = {
    kind: 'framework',
    adapterId: adapter.id,
    document,
    result: createFrameworkResult(document),
  }

  const registry = createAdapterRegistry([adapter])

  function collect(
    embedded: readonly EmbeddedStyleAnalysis[] = [],
    external: readonly ExternalStyleAnalysis[] = [],
    imported: readonly ImportedStyleAnalysis[] = [],
  ) {
    return collectComponentStyleBoundaries([analysis], embedded, external, imported, registry)
  }

  return { first, second, lookup, collect }
}

function createBlock(frameworkId?: string): EmbeddedStyleBlock {
  return {
    languageId: 'css',
    location: resolve(10, 20),
    component,
    scopes,
    ...(frameworkId !== undefined ? { frameworkId } : {}),
  }
}

function createReference(frameworkId?: string): ExternalStyleReference {
  return {
    specifier: './card.css',
    location: resolve(10, 20),
    specifierLocation: resolve(10, 20),
    component,
    scopes,
    ...(frameworkId !== undefined ? { frameworkId } : {}),
  }
}

function createEmbedded(frameworkId?: string): EmbeddedStyleAnalysis {
  return {
    block: createBlock(frameworkId),
    adapterId: 'css',
    result,
  }
}

function createExternal(frameworkId?: string): ExternalStyleAnalysis {
  return {
    importerUri: document.uri,
    reference: createReference(frameworkId),
    targetUri: stylesheet.uri,
    adapterId: 'css',
    result,
  }
}

function createImported(
  kind: 'embedded' | 'external',
  frameworkId?: string,
): ImportedStyleAnalysis {
  return {
    origin:
      kind === 'embedded'
        ? {
            kind,
            importerUri: document.uri,
            block: createBlock(frameworkId),
          }
        : {
            kind,
            importerUri: document.uri,
            reference: createReference(frameworkId),
          },
    importChain: [],
    targetUri: stylesheet.uri,
    adapterId: 'css',
    result,
  }
}

describe('Component style-boundary framework provenance', () => {
  it('dispatches embedded styles to the originating framework', () => {
    const fixture = createFixture()
    const interpretations = fixture.collect([createEmbedded('first')])

    expect(fixture.first).toHaveBeenCalledExactlyOnceWith(result.rules, scopes)
    expect(fixture.second).not.toHaveBeenCalled()
    expect(interpretations).toHaveLength(1)
    expect(interpretations[0]?.frameworkId).toBe('first')
  })

  it('dispatches external styles to the originating framework', () => {
    const fixture = createFixture()
    const interpretations = fixture.collect([], [createExternal('second')])

    expect(fixture.second).toHaveBeenCalledExactlyOnceWith(result.rules, scopes)
    expect(fixture.first).not.toHaveBeenCalled()
    expect(interpretations).toHaveLength(1)
    expect(interpretations[0]?.frameworkId).toBe('second')
  })

  it.each(['embedded', 'external'] as const)(
    'preserves framework ownership through imported styles with %s origins',
    (kind) => {
      const fixture = createFixture()
      const interpretations = fixture.collect([], [], [createImported(kind, 'first')])

      expect(fixture.first).toHaveBeenCalledExactlyOnceWith(result.rules, scopes)
      expect(fixture.second).not.toHaveBeenCalled()
      expect(interpretations).toHaveLength(1)
      expect(interpretations[0]?.frameworkId).toBe('first')
    },
  )

  it('retains independent interpretations of identical styling evidence', () => {
    const fixture = createFixture()
    const interpretations = fixture.collect([
      createEmbedded('first'),
      createEmbedded('second'),
      createEmbedded('first'),
    ])

    expect(interpretations.map(({ frameworkId }) => frameworkId)).toEqual(['first', 'second'])
    expect(fixture.first).toHaveBeenCalledTimes(1)
    expect(fixture.second).toHaveBeenCalledTimes(1)
  })

  it('does not substitute capabilities for unknown framework identities', () => {
    const fixture = createFixture()

    expect(fixture.collect([createEmbedded('unknown')])).toEqual([])
    expect(fixture.lookup).toHaveBeenCalledExactlyOnceWith('unknown')
    expect(fixture.first).not.toHaveBeenCalled()
    expect(fixture.second).not.toHaveBeenCalled()
  })

  it('does not assign framework semantics to neutral resources', () => {
    const fixture = createFixture()

    expect(fixture.collect([createEmbedded()])).toEqual([])
    expect(fixture.lookup).not.toHaveBeenCalled()
    expect(fixture.first).not.toHaveBeenCalled()
    expect(fixture.second).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    'retains explicit and absent provenance independently (attributed first: %s)',
    (attributedFirst) => {
      const fixture = createFixture(false)
      const attributed = createEmbedded('first')
      const neutral = createEmbedded()

      const styles = attributedFirst
        ? [attributed, neutral, attributed, neutral]
        : [neutral, attributed, neutral, attributed]

      const interpretations = fixture.collect(styles)

      expect(interpretations).toHaveLength(2)
      expect(fixture.first).toHaveBeenCalledTimes(2)
      expect(fixture.lookup).not.toHaveBeenCalled()

      expect(interpretations.map(({ frameworkId }) => frameworkId)).toEqual(
        attributedFirst ? ['first', undefined] : [undefined, 'first'],
      )

      const explicit = interpretations.find(({ frameworkId }) => frameworkId === 'first')
      const implicit = interpretations.find(({ frameworkId }) => frameworkId === undefined)

      expect(explicit).toHaveProperty('frameworkId', 'first')
      expect(implicit).toBeDefined()
      expect(implicit).not.toHaveProperty('frameworkId')
    },
  )

  it('preserves standalone boundary interpretation without explicit provenance', () => {
    const fixture = createFixture(false)
    const interpretations = fixture.collect([createEmbedded()])

    expect(fixture.first).toHaveBeenCalledExactlyOnceWith(result.rules, scopes)
    expect(interpretations).toHaveLength(1)
    expect(interpretations[0]).not.toHaveProperty('frameworkId')
    expect(Object.isFrozen(interpretations[0])).toBe(true)
  })
})
