import { describe, expect, it } from 'vitest'
import { detectProjectResourceCycles } from '../src/project-resource-cycles.js'
import type {
  ProjectResourceRelationship,
  ProjectResourceTarget,
} from '../src/project-resources.js'
import { createSourceLocationResolver } from '../src/source.js'

function uri(name: string): string {
  return `file:///project/${name}.css`
}

function edge(
  from: string,
  to: string,
  offset = 0,
  target: ProjectResourceTarget = {
    kind: 'resolved',
    uri: uri(to),
  },
): ProjectResourceRelationship {
  const importerUri = uri(from)
  const location = createSourceLocationResolver({
    uri: importerUri,
    languageId: 'css',
    content: ' '.repeat(offset + 1),
  })(offset, offset + 1)

  return {
    importerUri,
    resource: {
      kind: 'stylesheet-import',
      reference: {
        specifier: `./${to}.css`,
        location,
        specifierLocation: location,
        placement: 'leading',
      },
      scopes: [{ kind: 'global' }],
    },
    target,
  }
}

describe('Project resource cycle detection', () => {
  it('handles an empty dependency graph', () => {
    expect(detectProjectResourceCycles([])).toEqual([])
  })

  it('does not report acyclic dependencies', () => {
    expect(detectProjectResourceCycles([edge('a', 'b'), edge('b', 'c'), edge('c', 'd')])).toEqual(
      [],
    )
  })

  it('detects a self-referencing resource', () => {
    const reference = edge('a', 'a')

    expect(detectProjectResourceCycles([reference])).toEqual([
      {
        code: 'core-resource-cycle',
        severity: 'warning',
        source: 'core',
        message: `Potential resource cycle: ${uri('a')} → ${uri('a')}`,
        location: reference.resource.reference.location,
      },
    ])
  })

  it('detects a direct dependency cycle', () => {
    const first = edge('a', 'b')
    const closing = edge('b', 'a')

    expect(detectProjectResourceCycles([first, closing])).toEqual([
      {
        code: 'core-resource-cycle',
        severity: 'warning',
        source: 'core',
        message: `Potential resource cycle: ${uri('a')} → ${uri('b')} → ${uri('a')}`,
        location: closing.resource.reference.location,
        relatedLocations: [first.resource.reference.location],
      },
    ])
  })

  it('preserves ordered evidence for indirect cycles', () => {
    const first = edge('a', 'b')
    const second = edge('b', 'c')
    const closing = edge('c', 'a')

    const diagnostics = detectProjectResourceCycles([first, second, closing])

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({
      location: closing.resource.reference.location,
      relatedLocations: [first.resource.reference.location, second.resource.reference.location],
    })
  })

  it('excludes dependencies preceding the cycle from its evidence', () => {
    const entry = edge('entry', 'a')
    const first = edge('a', 'b')
    const closing = edge('b', 'a')

    const diagnostics = detectProjectResourceCycles([entry, first, closing])

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.relatedLocations).toEqual([first.resource.reference.location])
    expect(diagnostics[0]?.message).not.toContain(uri('entry'))
  })

  it('does not mistake shared dependencies for cycles', () => {
    expect(
      detectProjectResourceCycles([
        edge('entry', 'a'),
        edge('entry', 'b'),
        edge('a', 'shared'),
        edge('b', 'shared'),
        edge('shared', 'tokens'),
      ]),
    ).toEqual([])
  })

  it('does not repeat cycle witnesses for multiple entry documents', () => {
    const diagnostics = detectProjectResourceCycles([
      edge('entry-a', 'a'),
      edge('entry-b', 'a'),
      edge('a', 'b'),
      edge('b', 'a'),
    ])

    expect(diagnostics).toHaveLength(1)
  })

  it('detects cycles in disconnected dependency graphs', () => {
    const firstClosing = edge('b', 'a')
    const secondClosing = edge('d', 'c')

    const diagnostics = detectProjectResourceCycles([
      edge('a', 'b'),
      firstClosing,
      edge('c', 'd'),
      secondClosing,
      edge('e', 'f'),
    ])

    expect(diagnostics.map(({ location }) => location)).toEqual([
      firstClosing.resource.reference.location,
      secondClosing.resource.reference.location,
    ])
  })

  it('preserves distinct authored cycle-closing references', () => {
    const first = edge('b', 'a', 0)
    const second = edge('b', 'a', 10)

    const diagnostics = detectProjectResourceCycles([edge('a', 'b'), first, second])

    expect(diagnostics.map(({ location }) => location)).toEqual([
      first.resource.reference.location,
      second.resource.reference.location,
    ])
  })

  it('ignores unresolved resource relationships', () => {
    const targets: readonly ProjectResourceTarget[] = [
      { kind: 'missing', uri: uri('a') },
      { kind: 'unsupported' },
      { kind: 'incompatible', uri: uri('a') },
      { kind: 'unavailable', uri: uri('a') },
      { kind: 'unsupported-language', uri: uri('a'), languageId: 'scss' },
    ]

    expect(
      detectProjectResourceCycles([
        edge('a', 'b'),
        ...targets.map((target) => edge('b', 'a', 0, target)),
      ]),
    ).toEqual([])
  })

  it('detects potential cycles involving conditional imports', () => {
    const closing = edge('b', 'a')

    const conditional: ProjectResourceRelationship = {
      ...closing,
      resource: {
        kind: 'stylesheet-import',
        scopes: [{ kind: 'global' }],
        reference: {
          specifier: './a.css',
          location: closing.resource.reference.location,
          specifierLocation: closing.resource.reference.specifierLocation,
          placement: 'leading',
          modifiers: 'screen',
        },
      },
    }

    const diagnostics = detectProjectResourceCycles([edge('a', 'b'), conditional])

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.message).toContain('Potential resource cycle')
  })

  it('handles deep dependency chains without recursive traversal', () => {
    const length = 20_000

    const relationships = Array.from({ length }, (_, index) =>
      edge(String(index), String(index + 1)),
    )

    expect(detectProjectResourceCycles(relationships)).toEqual([])
  })

  it('detects a cycle at the end of a deep dependency chain', () => {
    const length = 20_000

    const relationships = Array.from({ length }, (_, index) =>
      edge(String(index), String(index + 1)),
    )

    const closing = edge(String(length), String(length - 1))

    const diagnostics = detectProjectResourceCycles([...relationships, closing])

    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.location).toEqual(closing.resource.reference.location)
    expect(diagnostics[0]?.relatedLocations).toHaveLength(1)
  })

  it('returns immutable diagnostic snapshots', () => {
    const diagnostics = detectProjectResourceCycles([edge('a', 'b'), edge('b', 'a')])

    expect(Object.isFrozen(diagnostics)).toBe(true)
    expect(Object.isFrozen(diagnostics[0])).toBe(true)
    expect(Object.isFrozen(diagnostics[0]?.location)).toBe(true)
    expect(Object.isFrozen(diagnostics[0]?.relatedLocations)).toBe(true)
    expect(Object.isFrozen(diagnostics[0]?.relatedLocations?.[0])).toBe(true)
  })
})
