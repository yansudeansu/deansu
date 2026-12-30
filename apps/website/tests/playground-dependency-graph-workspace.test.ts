import { describe, expect, it } from 'vitest'
import type { ProjectAnalysisUpdate } from '@deansu/core'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { buildPlaygroundDependencyGraph } from '../src/playground/dependency-graph.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  removePlaygroundItem,
  renamePlaygroundItem,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

function completed(update: ProjectAnalysisUpdate) {
  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return buildPlaygroundDependencyGraph(update.result)
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    '<!doctype html><html><head><title>Example</title></head><body><button class="button">Save</button></body></html>',
  )

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.css',
    "@import './buttons.css';\n:root { --accent: blue; }",
  )

  return addPlaygroundFile(workspace, null, 'buttons.css', '.button { color: var(--accent); }')
}

describe('Multi-file playground dependency graph', () => {
  it('represents every workspace document and its occurrences', async () => {
    const graph = completed(await createPlaygroundAnalyzer().analyze(createWorkspace()))

    const documents = graph.nodes.filter(({ kind }) => kind === 'document')

    expect(documents.map(({ label }) => label)).toEqual(['index.html', 'index.css', 'buttons.css'])

    const occurrences = graph.nodes.filter(
      ({ kind, location }) => kind !== 'document' && location !== undefined,
    )

    expect(occurrences).toHaveLength(4)

    for (const occurrence of occurrences) {
      const document = documents.find(({ location }) => location?.uri === occurrence.location?.uri)

      expect(document).toBeDefined()

      expect(graph.edges).toContainEqual(
        expect.objectContaining({
          kind: 'contains',
          source: document?.id,
          target: occurrence.id,
        }),
      )
    }
  })

  it('preserves custom property dependencies across stylesheets', async () => {
    const graph = completed(await createPlaygroundAnalyzer().analyze(createWorkspace()))

    const dependencies = graph.edges.filter(({ kind }) => kind === 'depends-on')

    expect(dependencies).toHaveLength(1)

    const dependency = dependencies[0]
    const source = graph.nodes.find(({ id }) => id === dependency?.source)
    const target = graph.nodes.find(({ id }) => id === dependency?.target)

    expect(source).toMatchObject({
      kind: 'custom-property-reference',
      label: '--accent',
      location: { uri: 'playground:///buttons.css' },
    })

    expect(target).toMatchObject({
      kind: 'custom-property-definition',
      label: '--accent',
      location: { uri: 'playground:///index.css' },
    })

    expect(dependency?.evidence?.kind).toBe('inferred')
  })

  it('preserves potential conflict evidence without inventing resource relationships', async () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      ':root { --accent: blue; } .button { color: red; }',
    )

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))

    expect(graph.nodes.filter(({ kind }) => kind === 'document')).toHaveLength(3)

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({
        kind: 'class-definition',
        label: '.button',
        location: expect.objectContaining({
          uri: 'playground:///buttons.css',
        }),
      }),
    )

    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toHaveLength(1)
    expect(graph.edges.filter(({ kind }) => kind === 'imports')).toEqual([])

    const conflicts = graph.edges.filter(({ kind }) => kind === 'potential-conflict')

    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]?.evidence?.kind).toBe('inferred')
    expect(conflicts[0]?.overlappingProperties).toEqual(['color'])
  })

  it('projects potential conflicts across imported stylesheets', async () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './buttons.css';\n.button { color: red; }",
    )

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))

    const conflicts = graph.edges.filter(({ kind }) => kind === 'potential-conflict')

    expect(conflicts).toHaveLength(1)

    const conflict = conflicts[0]
    const source = graph.nodes.find(({ id }) => id === conflict?.source)
    const target = graph.nodes.find(({ id }) => id === conflict?.target)

    expect([source?.location?.uri, target?.location?.uri].toSorted()).toEqual([
      'playground:///buttons.css',
      'playground:///index.css',
    ])

    expect(conflict?.overlappingProperties).toEqual(['color'])
  })

  it('removes stale nodes and relationships after deleting a stylesheet', async () => {
    const analysis = createPlaygroundAnalyzer()
    const workspace = createWorkspace()

    const initial = completed(await analysis.analyze(workspace))

    const removedIds = new Set(
      initial.nodes
        .filter(({ location }) => location?.uri === 'playground:///buttons.css')
        .map(({ id }) => id),
    )

    expect(removedIds.size).toBe(3)

    const graph = completed(await analysis.analyze(removePlaygroundItem(workspace, 3)))

    expect(graph.nodes.filter(({ kind }) => kind === 'document')).toHaveLength(2)
    expect(graph.nodes.some(({ id }) => removedIds.has(id))).toBe(false)

    expect(
      graph.edges.some(({ source, target }) => removedIds.has(source) || removedIds.has(target)),
    ).toBe(false)

    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toEqual([])
    expect(graph.nodes.filter(({ kind }) => kind === 'class-definition')).toEqual([])
    expect(graph.nodes.filter(({ kind }) => kind === 'class-reference')).toHaveLength(1)
  })

  it('updates source identities when a stylesheet is renamed', async () => {
    const analysis = createPlaygroundAnalyzer()
    const workspace = createWorkspace()

    const initial = completed(await analysis.analyze(workspace))

    const renamed = renamePlaygroundItem(workspace, 3, 'controls.css')
    const graph = completed(await analysis.analyze(renamed))

    expect(graph.nodes.some(({ location }) => location?.uri === 'playground:///buttons.css')).toBe(
      false,
    )

    const renamedNodes = graph.nodes.filter(
      ({ location }) => location?.uri === 'playground:///controls.css',
    )

    expect(renamedNodes).toHaveLength(3)

    const previousSymbol = initial.nodes.find(
      ({ kind, label }) => kind === 'class' && label === '.button',
    )

    const currentSymbol = graph.nodes.find(
      ({ kind, label }) => kind === 'class' && label === '.button',
    )

    expect(currentSymbol).toEqual(previousSymbol)
    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toHaveLength(1)

    const ids = new Set(graph.nodes.map(({ id }) => id))

    for (const edge of graph.edges) {
      expect(ids.has(edge.source)).toBe(true)
      expect(ids.has(edge.target)).toBe(true)
    }
  })

  it('clears previous relationships when returning to an empty workspace', async () => {
    const analysis = createPlaygroundAnalyzer()

    await analysis.analyze(createWorkspace())

    const graph = completed(await analysis.analyze(createPlaygroundWorkspace()))

    expect(graph.nodes).toEqual([])

    expect(graph.edges).toEqual([])
  })
})

describe('Playground graph stylesheet relationships', () => {
  it('updates HTML stylesheet relationships when a target is removed and restored', async () => {
    const analysis = createPlaygroundAnalyzer()
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      '<link rel="stylesheet" href="./card.css">' +
        '<link rel="stylesheet" href="./missing.css">' +
        '<link rel="stylesheet" href="https://example.com/remote.css">',
    )
    workspace = addPlaygroundFile(workspace, null, 'card.css', '')

    const initial = completed(await analysis.analyze(workspace))
    expect(initial.nodes.filter(({ kind }) => kind === 'document')).toHaveLength(2)
    expect(initial.edges.filter(({ kind }) => kind === 'external-style')).toHaveLength(1)

    workspace = removePlaygroundItem(workspace, 2)
    const removed = completed(await analysis.analyze(workspace))

    expect(removed.nodes.filter(({ kind }) => kind === 'document')).toHaveLength(1)
    expect(removed.edges.filter(({ kind }) => kind === 'external-style')).toEqual([])

    workspace = addPlaygroundFile(workspace, null, 'card.css', '')
    const restored = completed(await analysis.analyze(workspace))

    expect(restored.nodes).toEqual(initial.nodes)
    expect(restored.edges).toEqual(initial.edges)
  })

  it('preserves authored HTML stylesheet relationships', async () => {
    let workspace = createPlaygroundWorkspace()
    const first = '<link rel="stylesheet" href="./card.css">'
    const second = '<link rel="stylesheet" href="./card.css" media="print">'
    const content = first + second

    workspace = addPlaygroundFile(workspace, null, 'index.html', content)
    workspace = addPlaygroundFile(workspace, null, 'card.css', "@import './tokens.css';")
    workspace = addPlaygroundFile(workspace, null, 'tokens.css', '')
    workspace = addPlaygroundFile(workspace, null, 'unrelated.css', '')

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))
    const links = graph.edges.filter(({ kind }) => kind === 'external-style')
    const imports = graph.edges.filter(({ kind }) => kind === 'imports')
    const label = (id: string) => graph.nodes.find((node) => node.id === id)?.label

    expect(links).toHaveLength(2)
    expect(new Set(links.map(({ id }) => id)).size).toBe(2)
    expect(links.map(({ source, target }) => [label(source), label(target)])).toEqual([
      ['index.html', 'card.css'],
      ['index.html', 'card.css'],
    ])
    expect(links.map(({ location }) => location?.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.html',
    ])
    expect(links.map(({ location }) => location?.range.start.offset)).toEqual([0, first.length])
    expect(imports.map(({ source, target }) => [label(source), label(target)])).toEqual([
      ['card.css', 'tokens.css'],
    ])
    expect(graph.nodes.filter(({ label }) => label === 'card.css')).toHaveLength(1)
    expect(graph.nodes.some(({ label }) => label === 'unrelated.css')).toBe(true)
  })

  it('represents independent empty documents without inventing relationships', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(workspace, null, 'first.css', '')
    workspace = addPlaygroundFile(workspace, null, 'second.css', '')

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))

    expect(graph.nodes.map(({ label }) => label)).toEqual(['first.css', 'second.css'])
    expect(graph.edges).toEqual([])
  })

  it('represents authored imports with their original source locations', async () => {
    const graph = completed(await createPlaygroundAnalyzer().analyze(createWorkspace()))
    const imports = graph.edges.filter(({ kind }) => kind === 'imports')

    expect(imports).toHaveLength(1)

    const relationship = imports[0]
    const source = graph.nodes.find(({ id }) => id === relationship?.source)
    const target = graph.nodes.find(({ id }) => id === relationship?.target)

    expect(source?.label).toBe('index.css')
    expect(target?.label).toBe('buttons.css')
    expect(relationship?.location?.uri).toBe('playground:///index.css')
    expect(relationship?.location?.range.start.offset).toBe(0)
  })

  it('preserves direct relationships throughout a transitive import chain', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(workspace, null, 'index.css', "@import './base.css';")
    workspace = addPlaygroundFile(workspace, null, 'base.css', "@import './tokens.css';")
    workspace = addPlaygroundFile(workspace, null, 'tokens.css', ':root { --accent: blue; }')

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))
    const nodes = new Map(graph.nodes.map((node) => [node.id, node]))

    const imports = graph.edges
      .filter(({ kind }) => kind === 'imports')
      .map(({ source, target }) => [nodes.get(source)?.label, nodes.get(target)?.label])

    expect(imports).toHaveLength(2)
    expect(imports).toEqual(
      expect.arrayContaining([
        ['index.css', 'base.css'],
        ['base.css', 'tokens.css'],
      ]),
    )
  })

  it('preserves repeated authored imports without duplicating document nodes', async () => {
    let workspace = createWorkspace()

    workspace = updatePlaygroundFile(
      workspace,
      2,
      "@import './buttons.css';\n@import './buttons.css';",
    )

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))
    const imports = graph.edges.filter(({ kind }) => kind === 'imports')

    expect(graph.nodes.filter(({ kind }) => kind === 'document')).toHaveLength(3)
    expect(imports).toHaveLength(2)
    expect(new Set(imports.map(({ id }) => id)).size).toBe(2)
    expect(new Set(imports.map(({ location }) => location?.range.start.offset)).size).toBe(2)
  })

  it('removes authored relationships while preserving unaffected source identities', async () => {
    const analysis = createPlaygroundAnalyzer()
    const workspace = createWorkspace()
    const initial = completed(await analysis.analyze(workspace))

    const updated = updatePlaygroundFile(workspace, 2, ':root { --accent: blue; }')
    const graph = completed(await analysis.analyze(updated))

    expect(initial.edges.filter(({ kind }) => kind === 'imports')).toHaveLength(1)
    expect(graph.edges.filter(({ kind }) => kind === 'imports')).toEqual([])

    const buttonNodes = (value: ReturnType<typeof completed>) =>
      value.nodes.filter(({ location }) => location?.uri === 'playground:///buttons.css')

    expect(buttonNodes(initial)).toHaveLength(3)
    expect(buttonNodes(graph)).toEqual(buttonNodes(initial))
  })

  it('does not invent resolved relationships for missing resources', async () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'index.css',
      "@import './missing.css';",
    )

    const graph = completed(await createPlaygroundAnalyzer().analyze(workspace))

    expect(graph.nodes.map(({ label }) => label)).toEqual(['index.css'])
    expect(graph.edges.filter(({ kind }) => kind === 'imports')).toEqual([])
  })
})
