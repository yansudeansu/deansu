import { describe, expect, it } from 'vitest'
import type {
  PlaygroundGraphEdge,
  PlaygroundGraphNode,
} from '../src/playground/dependency-graph.js'
import { presentPlaygroundDependencyGraph } from '../src/playground/dependency-graph-presentation.js'

describe('presentPlaygroundDependencyGraph', () => {
  it('presents an empty graph', () => {
    expect(presentPlaygroundDependencyGraph({ nodes: [], edges: [] })).toEqual({
      nodes: [],
      edges: [],
    })
  })

  it.each([
    ['document', 'Document', 'neutral', 'documents'],
    ['class', 'Class', 'primary', 'symbols'],
    ['custom-property', 'Custom property', 'primary', 'symbols'],
    ['class-definition', 'Class definition', 'success', 'definitions'],
    ['class-reference', 'Class reference', 'information', 'references'],
    ['custom-property-definition', 'Custom property definition', 'success', 'definitions'],
    ['custom-property-reference', 'Custom property reference', 'information', 'references'],
    ['conflict-candidate', 'Potential conflict candidate', 'warning', 'conflicts'],
  ] as const)('presents %s nodes', (kind, description, tone, group) => {
    const node: PlaygroundGraphNode = {
      id: 'node',
      kind,
      label: 'Example',
    }

    expect(presentPlaygroundDependencyGraph({ nodes: [node], edges: [] }).nodes).toEqual([
      {
        id: 'node',
        label: 'Example',
        description,
        tone,
        group,
      },
    ])
  })

  it.each([
    ['markup', 'Markup document'],
    ['included', 'Included stylesheet'],
    ['indexed-only', 'Indexed-only stylesheet'],
  ] as const)('distinguishes %s documents', (documentParticipation, description) => {
    const node: PlaygroundGraphNode = {
      id: 'document',
      kind: 'document',
      label: 'index.css',
      documentParticipation,
    }

    expect(presentPlaygroundDependencyGraph({ nodes: [node], edges: [] }).nodes).toEqual([
      {
        id: 'document',
        label: 'index.css',
        description,
        tone: 'neutral',
        group: 'documents',
      },
    ])
  })

  it.each([
    ['static', 'Class reference', 'information'],
    ['possible', 'Possible class reference', 'information'],
    ['unresolved', 'Unresolved class reference', 'warning'],
  ] as const)('distinguishes %s class references', (referenceKind, description, tone) => {
    const node: PlaygroundGraphNode = {
      id: 'reference',
      kind: 'class-reference',
      label: '.button',
      referenceKind,
    }

    expect(presentPlaygroundDependencyGraph({ nodes: [node], edges: [] }).nodes).toEqual([
      {
        id: 'reference',
        label: '.button',
        description,
        tone,
        group: 'references',
      },
    ])
  })

  it('distinguishes potentially unresolved custom property references', () => {
    const node: PlaygroundGraphNode = {
      id: 'reference',
      kind: 'custom-property-reference',
      label: '--color',
      potentiallyUnresolved: true,
    }

    expect(presentPlaygroundDependencyGraph({ nodes: [node], edges: [] }).nodes).toEqual([
      {
        id: 'reference',
        label: '--color',
        description: 'Potentially unresolved reference',
        tone: 'warning',
        group: 'references',
      },
    ])
  })

  it.each([
    ['contains', 'Contains', 'neutral', {}],
    ['defines', 'Defines', 'success', {}],
    ['references', 'References', 'information', {}],
    ['uses', 'Uses', 'information', {}],
    ['depends-on', 'Depends on', 'primary', { dashed: true }],
    ['potential-conflict', 'Potential conflict', 'warning', { directed: false, dashed: true }],
  ] as const)('presents %s relationships', (kind, label, tone, details) => {
    const edge: PlaygroundGraphEdge = {
      id: 'edge',
      kind,
      source: 'source',
      target: 'target',
    }

    expect(presentPlaygroundDependencyGraph({ nodes: [], edges: [edge] }).edges).toEqual([
      {
        id: 'edge',
        source: 'source',
        target: 'target',
        label,
        tone,
        ...details,
      },
    ])
  })

  it('distinguishes potential cycle relationships', () => {
    const edge: PlaygroundGraphEdge = {
      id: 'cycle',
      kind: 'depends-on',
      source: 'reference',
      target: 'definition',
      potentialCycle: true,
    }

    expect(presentPlaygroundDependencyGraph({ nodes: [], edges: [edge] }).edges).toEqual([
      {
        id: 'cycle',
        source: 'reference',
        target: 'definition',
        label: 'Potential cycle',
        tone: 'warning',
        dashed: true,
      },
    ])
  })

  it('orders semantic columns while preserving order within each column', () => {
    const nodes: readonly PlaygroundGraphNode[] = [
      { id: 'symbol', kind: 'class', label: '.button' },
      { id: 'reference', kind: 'class-reference', label: '.button' },
      { id: 'conflict', kind: 'conflict-candidate', label: 'color' },
      { id: 'definition', kind: 'class-definition', label: '.button' },
      { id: 'css', kind: 'document', label: 'index.css' },
      { id: 'property', kind: 'custom-property', label: '--color' },
      { id: 'html', kind: 'document', label: 'index.html' },
    ]

    const presentation = presentPlaygroundDependencyGraph({
      nodes,
      edges: [],
    })

    expect(presentation.nodes.map(({ id }) => id)).toEqual([
      'css',
      'html',
      'definition',
      'reference',
      'symbol',
      'property',
      'conflict',
    ])
  })

  it('preserves relationship order and identifiers', () => {
    const edges: readonly PlaygroundGraphEdge[] = [
      { id: 'second', kind: 'references', source: 'b', target: 'c' },
      { id: 'first', kind: 'defines', source: 'a', target: 'c' },
    ]

    const presentation = presentPlaygroundDependencyGraph({
      nodes: [],
      edges,
    })

    expect(
      presentation.edges.map(({ id, source, target }) => ({
        id,
        source,
        target,
      })),
    ).toEqual([
      { id: 'second', source: 'b', target: 'c' },
      { id: 'first', source: 'a', target: 'c' },
    ])
  })
})
