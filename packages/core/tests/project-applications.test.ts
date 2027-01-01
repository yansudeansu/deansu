import type {
  ApplicationEntryEvidence,
  FrameworkAnalysisResult,
  HtmlScriptReference,
  LanguageId,
} from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { snapshotFrameworkResult } from '../src/analysis-snapshot.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import { createLocalResourceResolver } from '../src/local-resource-resolution.js'
import { discoverProjectApplications } from '../src/project-applications.js'
import type { ProjectModuleRelationship } from '../src/project-module-relationships.js'

const { URL } = globalThis as typeof globalThis & {
  readonly URL: new (
    specifier: string,
    baseUri: string,
  ) => {
    readonly href: string
  }
}

const root = 'file:///project/'
const hostA = root + 'first.html'
const hostB = root + 'second.html'
const entryUri = root + 'arbitrary.ts'
const dependencyUri = root + 'dependency.ts'
const unrelatedUri = root + 'unrelated.ts'

const resolver = createLocalResourceResolver({
  rootUri: root,
  normalizeUri: (specifier, baseUri) => {
    try {
      return new URL(specifier, baseUri).href
    } catch {
      return undefined
    }
  },
})

function location(uri: string, start = 0, end = start + 10) {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function entry(
  uri: string,
  kind: ApplicationEntryEvidence['kind'] = 'bootstrap',
  start = 0,
  frameworkId = 'react',
): ApplicationEntryEvidence {
  return {
    kind,
    ...(kind === 'bootstrap' ? { frameworkId } : {}),
    location: location(uri, start),
    evidence: {
      kind: 'source',
      reason: 'Authored application entry',
      locations: [location(uri, start)],
    },
  }
}

function script(
  uri: string,
  specifier = 'arbitrary.ts',
  kind: HtmlScriptReference['kind'] = 'module',
  start = 20,
): HtmlScriptReference {
  return {
    kind,
    specifier,
    location: location(uri, start, start + 50),
    specifierLocation: location(uri, start + 15, start + 15 + specifier.length),
  }
}

function document(
  uri: string,
  languageId: LanguageId,
  findings: Partial<FrameworkAnalysisResult> = {},
): DocumentAnalysis {
  return {
    kind: 'framework',
    adapterId: languageId === 'html' ? 'html' : 'script',
    document: { uri, languageId, content: '' },
    result: snapshotFrameworkResult({
      documentUri: uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
      ...findings,
    }),
  }
}

function host(uri = hostA, references: readonly HtmlScriptReference[] = []) {
  return document(uri, 'html', {
    applicationEntries: [entry(uri, 'document')],
    htmlScriptReferences: references,
  })
}

function bootstrap(uri = entryUri, entries: readonly ApplicationEntryEvidence[] = [entry(uri)]) {
  return document(uri, 'typescript', {
    applicationEntries: entries,
  })
}

function dependency(importerUri = entryUri, targetUri = dependencyUri): ProjectModuleRelationship {
  return {
    importerUri,
    targetUri,
    match: 'exact',
    reference: {
      specifier: './dependency.ts',
      location: location(importerUri),
      specifierLocation: location(importerUri, 2, 8),
    },
  }
}

function discover(
  documents: readonly DocumentAnalysis[],
  relationships: readonly ProjectModuleRelationship[] = [],
) {
  return discoverProjectApplications(documents, relationships, resolver)
}

describe('authored project application identities', () => {
  it('retains a standalone authored HTML application', () => {
    const result = discover([host()])

    expect(result.applications).toHaveLength(1)
    expect(result.applications[0]).toMatchObject({
      entry: { kind: 'document' },
      reachableDocumentUris: [hostA],
      scriptRelationships: [],
    })
    expect(result.applications[0]?.host).toBeUndefined()
  })

  it('retains a standalone bootstrap application', () => {
    const result = discover([bootstrap()])

    expect(result.applications).toHaveLength(1)
    expect(result.applications[0]).toMatchObject({
      entry: entry(entryUri),
      reachableDocumentUris: [entryUri],
    })
  })

  it('does not infer applications from module graph roots', () => {
    const result = discover([bootstrap(entryUri, []), bootstrap(dependencyUri, [])], [dependency()])

    expect(result.applications).toEqual([])
  })

  it('distinguishes multiple operations in the same source document', () => {
    const result = discover([
      bootstrap(entryUri, [entry(entryUri, 'bootstrap', 0), entry(entryUri, 'bootstrap', 30)]),
    ])

    expect(result.applications).toHaveLength(2)
    expect(new Set(result.applications.map(({ id }) => id)).size).toBe(2)
  })

  it('distinguishes framework provenance at the same source location', () => {
    const result = discover([
      bootstrap(entryUri, [
        entry(entryUri, 'bootstrap', 0, 'react'),
        entry(entryUri, 'bootstrap', 0, 'vue'),
      ]),
    ])

    expect(result.applications).toHaveLength(2)
    expect(new Set(result.applications.map(({ id }) => id)).size).toBe(2)
  })

  it.each(['arbitrary.ts', './arbitrary.ts'])(
    'links an exact authored HTML script URL: %s',
    (specifier) => {
      const result = discover([host(hostA, [script(hostA, specifier)]), bootstrap()])

      expect(result.applications).toHaveLength(1)
      expect(result.htmlScriptRelationships).toHaveLength(1)
      expect(result.htmlScriptRelationships[0]).toMatchObject({
        hostUri: hostA,
        status: 'resolved',
        targetUri: entryUri,
      })
      expect(result.applications[0]).toMatchObject({
        host: entry(hostA, 'document'),
        entry: entry(entryUri),
        reachableDocumentUris: [entryUri, hostA],
      })
    },
  )

  it('keeps two hosts of the same bootstrap distinct', () => {
    const result = discover([
      host(hostA, [script(hostA)]),
      host(hostB, [script(hostB)]),
      bootstrap(),
    ])

    expect(result.applications).toHaveLength(2)
    expect(new Set(result.applications.map(({ id }) => id)).size).toBe(2)

    for (const application of result.applications) {
      expect(application.reachableDocumentUris).toEqual(
        [entryUri, application.host?.location.uri].toSorted(),
      )
    }
  })

  it('distinguishes every host and bootstrap operation combination', () => {
    const result = discover([
      host(hostA, [script(hostA)]),
      host(hostB, [script(hostB)]),
      bootstrap(entryUri, [entry(entryUri, 'bootstrap', 0), entry(entryUri, 'bootstrap', 30)]),
    ])

    expect(result.applications).toHaveLength(4)
    expect(new Set(result.applications.map(({ id }) => id)).size).toBe(4)

    for (const uri of [hostA, hostB]) {
      const applications = result.applications.filter(
        (application) => application.host?.location.uri === uri,
      )

      expect(applications).toHaveLength(2)
      expect(applications.map(({ entry }) => entry.location.range.start.offset).toSorted()).toEqual(
        [0, 30],
      )
    }
  })

  it('retains repeated script occurrences without duplicating applications', () => {
    const result = discover([
      host(hostA, [
        script(hostA, 'arbitrary.ts', 'module', 20),
        script(hostA, 'arbitrary.ts', 'module', 80),
      ]),
      bootstrap(),
    ])

    expect(result.applications).toHaveLength(1)
    expect(result.htmlScriptRelationships).toHaveLength(2)
    expect(result.applications[0]?.scriptRelationships).toHaveLength(2)
  })

  it('retains a separate unrelated authored application', () => {
    const result = discover([host(hostA, [script(hostA)]), bootstrap(), bootstrap(unrelatedUri)])

    expect(result.applications).toHaveLength(2)

    const unrelated = result.applications.find(({ entry }) => entry.location.uri === unrelatedUri)

    expect(unrelated?.host).toBeUndefined()
    expect(unrelated?.reachableDocumentUris).toEqual([unrelatedUri])
  })

  it('links bootstrap evidence reachable through a module dependency', () => {
    const result = discover(
      [host(hostA, [script(hostA)]), bootstrap(entryUri, []), bootstrap(dependencyUri)],
      [dependency()],
    )

    expect(result.applications).toHaveLength(1)
    expect(result.applications[0]).toMatchObject({
      host: entry(hostA, 'document'),
      entry: entry(dependencyUri),
      reachableDocumentUris: [entryUri, dependencyUri, hostA],
    })
  })

  it('does not traverse module dependencies from a classic script reference', () => {
    const result = discover(
      [
        host(hostA, [script(hostA, 'arbitrary.ts', 'classic')]),
        bootstrap(entryUri, []),
        bootstrap(dependencyUri),
      ],
      [dependency()],
    )

    expect(result.applications).toHaveLength(2)

    const html = result.applications.find(({ entry }) => entry.kind === 'document')

    expect(html?.reachableDocumentUris).toEqual([entryUri, hostA])
  })

  it('does not include unrelated module graph roots in host reachability', () => {
    const result = discover(
      [
        host(hostA, [script(hostA)]),
        bootstrap(),
        bootstrap(dependencyUri, []),
        bootstrap(unrelatedUri, []),
      ],
      [dependency(unrelatedUri, dependencyUri)],
    )

    expect(result.applications).toHaveLength(1)
    expect(result.applications[0]?.reachableDocumentUris).toEqual([entryUri, hostA])
  })

  it('preserves application identities across document enumeration order', () => {
    const documents = [host(hostA, [script(hostA)]), host(hostB, [script(hostB)]), bootstrap()]

    expect(discover(documents).applications.map(({ id }) => id)).toEqual(
      discover([...documents].reverse()).applications.map(({ id }) => id),
    )
  })
})

describe('HTML script resolution boundaries', () => {
  it.each([
    'missing.ts',
    'arbitrary',
    '/arbitrary.ts',
    'https://example.com/arbitrary.ts',
    '../outside.ts',
    'arbitrary.ts?version=1',
    'arbitrary.ts#fragment',
  ])('retains unresolved evidence for %s', (specifier) => {
    const result = discover([host(hostA, [script(hostA, specifier)]), bootstrap()])

    expect(result.applications).toHaveLength(2)
    expect(result.htmlScriptRelationships[0]).toMatchObject({
      status: 'unresolved',
      reference: { specifier },
      reason: expect.any(String),
    })
    expect(result.htmlScriptRelationships[0]?.targetUri).toBeUndefined()
  })

  it('uses relative URL semantics without module resolution fallback', () => {
    const resolve = vi.fn(resolver)

    discoverProjectApplications([host(hostA, [script(hostA)]), bootstrap()], [], resolve)

    expect(resolve).toHaveBeenCalledExactlyOnceWith('arbitrary.ts', hostA, 'relative-url')
  })

  it('respects authored resolution limitations before invoking the resolver', () => {
    const resolve = vi.fn(resolver)
    const reference = {
      ...script(hostA),
      resolutionLimitation: {
        reason: 'Authored base URL prevents resolution',
        location: location(hostA),
      },
    }

    const result = discoverProjectApplications([host(hostA, [reference]), bootstrap()], [], resolve)

    expect(resolve).not.toHaveBeenCalled()
    expect(result.htmlScriptRelationships[0]).toMatchObject({
      status: 'unresolved',
      reason: reference.resolutionLimitation.reason,
    })
  })

  it('does not resolve script URLs to HTML documents', () => {
    const result = discover([host(hostA, [script(hostA, 'second.html')]), host(hostB)])

    expect(result.applications).toHaveLength(2)
    expect(result.htmlScriptRelationships[0]?.status).toBe('unresolved')
  })

  it('does not resolve script URLs to failed script analyses', () => {
    const result = discover([
      host(hostA, [script(hostA)]),
      document(entryUri, 'typescript', {
        status: 'failed',
        applicationEntries: [entry(entryUri)],
      }),
    ])

    expect(result.applications).toHaveLength(1)
    expect(result.htmlScriptRelationships[0]?.status).toBe('unresolved')
  })

  it('retains script relationships without inventing authored document entries', () => {
    const result = discover([
      document(hostA, 'html', {
        htmlScriptReferences: [script(hostA)],
      }),
      bootstrap(),
    ])

    expect(result.htmlScriptRelationships[0]?.status).toBe('resolved')
    expect(result.applications).toHaveLength(1)
    expect(result.applications[0]?.host).toBeUndefined()
  })

  it('rejects script references attributed to a different source document', () => {
    const result = discover([host(hostA, [script(hostB)]), bootstrap()])

    expect(result.htmlScriptRelationships).toEqual([])
    expect(result.applications).toHaveLength(2)
  })
})

describe('application discovery immutability', () => {
  it('freezes identities, relationships and reachability collections', () => {
    const result = discover([host(hostA, [script(hostA)]), bootstrap()])

    const application = result.applications[0]
    const relationship = result.htmlScriptRelationships[0]

    expect(application).toBeDefined()
    expect(relationship).toBeDefined()

    for (const value of [
      result,
      result.applications,
      result.htmlScriptRelationships,
      application,
      application?.entry,
      application?.host,
      application?.reachableDocumentUris,
      application?.scriptRelationships,
      relationship,
      relationship?.reference,
    ]) {
      expect(Object.isFrozen(value)).toBe(true)
    }
  })
})
