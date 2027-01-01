import { describe, expect, it, vi } from 'vitest'
import type { ModuleImportReference } from '@deansu/contracts'
import {
  collectProjectModuleRelationships,
  createProjectModuleGraph,
  type ProjectModuleRelationship,
} from '../src/project-module-relationships.js'

function reference(uri: string, specifier: string): ModuleImportReference {
  const location = {
    uri,
    range: {
      start: { line: 0, column: 0, offset: 0 },
      end: { line: 0, column: specifier.length, offset: specifier.length },
    },
  }

  return { specifier, location, specifierLocation: location }
}

function document(uri: string, ...specifiers: string[]) {
  return { uri, imports: specifiers.map((specifier) => reference(uri, specifier)) }
}

function relationship(importerUri: string, targetUri: string): ProjectModuleRelationship {
  return {
    importerUri,
    targetUri,
    reference: reference(importerUri, './module'),
    match: 'exact',
  }
}

describe('Project module relationships', () => {
  it('preserves exact and unique extension source matches', async () => {
    const app = document('file:///project/App.tsx', './Card', './Widget.vue')
    const result = await collectProjectModuleRelationships(
      [app, document('file:///project/Card.tsx'), document('file:///project/Widget.vue')],
      (specifier) => `file:///project/${specifier.slice(2)}`,
    )

    expect(result).toEqual([
      {
        importerUri: app.uri,
        reference: app.imports[0],
        targetUri: 'file:///project/Card.tsx',
        match: 'unique-extension-candidate',
      },
      {
        importerUri: app.uri,
        reference: app.imports[1],
        targetUri: 'file:///project/Widget.vue',
        match: 'exact',
      },
    ])
    expect(Object.isFrozen(result)).toBe(true)
  })

  it('does not select ambiguous or unavailable module candidates', async () => {
    const result = await collectProjectModuleRelationships(
      [
        document('file:///project/App.tsx', './Card', './Missing'),
        document('file:///project/Card.tsx'),
        document('file:///project/Card.jsx'),
      ],
      (specifier) => `file:///project/${specifier.slice(2)}`,
    )

    expect(result).toEqual([])
  })

  it('does not resolve unsupported or mismatched authored references', async () => {
    const resolve = vi.fn(() => 'file:///project/Card.tsx')

    const result = await collectProjectModuleRelationships(
      [
        {
          uri: 'file:///project/App.tsx',
          imports: [
            reference('file:///other/App.tsx', './Card'),
            reference('file:///project/App.tsx', '@/Card'),
            reference('file:///project/App.tsx', './Card?raw'),
          ],
        },
      ],
      resolve,
    )

    expect(result).toEqual([])
    expect(resolve).not.toHaveBeenCalled()
  })

  it('includes possible ancestors and sibling dependencies', () => {
    const relationships = [
      relationship('app', 'layout'),
      relationship('layout', 'card'),
      relationship('app', 'sidebar'),
    ]
    const graph = createProjectModuleGraph(relationships)

    expect(new Set(graph.getPotentiallyRelatedModuleUris('card'))).toEqual(
      new Set(['app', 'layout', 'card', 'sidebar']),
    )
  })

  it('does not connect independent applications through shared dependencies', () => {
    const relationships = [
      relationship('app-a', 'card-a'),
      relationship('app-a', 'shared'),
      relationship('app-b', 'card-b'),
      relationship('app-b', 'shared'),
    ]
    const graph = createProjectModuleGraph(relationships)

    expect(new Set(graph.getPotentiallyRelatedModuleUris('card-a'))).toEqual(
      new Set(['app-a', 'card-a', 'shared']),
    )
  })

  it('handles cycles without duplicating related modules', () => {
    const relationships = [
      relationship('app', 'card'),
      relationship('card', 'app'),
      relationship('app', 'card'),
    ]
    const graph = createProjectModuleGraph(relationships)

    expect(new Set(graph.getPotentiallyRelatedModuleUris('card'))).toEqual(new Set(['app', 'card']))

    expect(graph.getPotentiallyRelatedModuleUris('isolated')).toEqual(['isolated'])
  })
})

describe('Rooted project module graph', () => {
  const edge = (importerUri: string, targetUri: string) => ({
    importerUri,
    targetUri,
  })

  it('collects dependencies belonging to a selected entry', () => {
    const graph = createProjectModuleGraph([
      edge('app', 'card'),
      edge('card', 'shared'),
      edge('other-app', 'shared'),
      edge('other-app', 'other-card'),
    ])

    expect([...graph.getReachableModuleUris('app')].sort()).toEqual(['app', 'card', 'shared'])
  })

  it('retains independent possible entries for shared modules', () => {
    const graph = createProjectModuleGraph([
      edge('app', 'card'),
      edge('other-app', 'card'),
      edge('card', 'shared'),
    ])

    expect(graph.getPotentialEntryUris('shared')).toEqual(['app', 'other-app'])
  })

  it('does not include unrelated importers of shared dependencies', () => {
    const graph = createProjectModuleGraph([
      edge('app', 'card'),
      edge('card', 'shared'),
      edge('unrelated', 'shared'),
    ])

    expect(graph.getPotentialEntryUris('card')).toEqual(['app'])

    expect([...graph.getPotentiallyRelatedModuleUris('card')].sort()).toEqual([
      'app',
      'card',
      'shared',
    ])
  })

  it('handles cycles without inventing an entry point', () => {
    const graph = createProjectModuleGraph([edge('first', 'second'), edge('second', 'first')])

    expect([...graph.getReachableModuleUris('first')].sort()).toEqual(['first', 'second'])

    expect(graph.getPotentialEntryUris('first')).toEqual([])
  })

  it('retains an importing root outside a dependency cycle', () => {
    const graph = createProjectModuleGraph([
      edge('app', 'first'),
      edge('first', 'second'),
      edge('second', 'first'),
    ])

    expect(graph.getPotentialEntryUris('second')).toEqual(['app'])
  })

  it('preserves independent documents with no discovered dependencies', () => {
    const graph = createProjectModuleGraph([])

    expect(graph.getReachableModuleUris('standalone')).toEqual(['standalone'])
    expect(graph.getPotentialEntryUris('standalone')).toEqual(['standalone'])
  })
})
