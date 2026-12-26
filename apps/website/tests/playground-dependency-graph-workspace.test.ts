import { describe, expect, it } from 'vitest'
import {
  createPlaygroundAnalysis,
  type PlaygroundAnalysisUpdate,
} from '../src/playground/analysis.js'
import { buildPlaygroundDependencyGraph } from '../src/playground/dependency-graph.js'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  removePlaygroundStylesheet,
  renamePlaygroundStylesheet,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

function completed(update: PlaygroundAnalysisUpdate) {
  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return buildPlaygroundDependencyGraph(update.result)
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()

  workspace = updatePlaygroundFile(workspace, 1, '<button class="button">Save</button>')

  workspace = updatePlaygroundFile(
    workspace,
    2,
    "@import './buttons.css';\n:root { --accent: blue; }",
  )

  workspace = addPlaygroundStylesheet(workspace, 'buttons.css')

  return updatePlaygroundFile(workspace, 3, '.button { color: var(--accent); }')
}

describe('Multi-file playground dependency graph', () => {
  it('represents every workspace document and its occurrences', async () => {
    const graph = completed(await createPlaygroundAnalysis().analyze(createWorkspace()))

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
    const graph = completed(await createPlaygroundAnalysis().analyze(createWorkspace()))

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

  it('preserves indexed occurrences in unimported stylesheets without inventing conflicts', async () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      ':root { --accent: blue; } .button { color: red; }',
    )

    const graph = completed(await createPlaygroundAnalysis().analyze(workspace))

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
    expect(graph.edges.filter(({ kind }) => kind === 'potential-conflict')).toEqual([])
  })

  it('projects potential conflicts across imported stylesheets', async () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './buttons.css';\n.button { color: red; }",
    )

    const graph = completed(await createPlaygroundAnalysis().analyze(workspace))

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
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    const initial = completed(await analysis.analyze(workspace))

    const removedIds = new Set(
      initial.nodes
        .filter(({ location }) => location?.uri === 'playground:///buttons.css')
        .map(({ id }) => id),
    )

    expect(removedIds.size).toBe(3)

    const graph = completed(await analysis.analyze(removePlaygroundStylesheet(workspace, 3)))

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
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    const initial = completed(await analysis.analyze(workspace))

    const renamed = renamePlaygroundStylesheet(workspace, 3, 'controls.css')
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
    const analysis = createPlaygroundAnalysis()

    await analysis.analyze(createWorkspace())

    const graph = completed(await analysis.analyze(createPlaygroundWorkspace()))

    expect(graph.nodes.map(({ kind, label }) => ({ kind, label }))).toEqual([
      { kind: 'document', label: 'index.html' },
      { kind: 'document', label: 'index.css' },
    ])

    expect(graph.edges).toEqual([])
  })
})

describe('Playground graph stylesheet participation', () => {
  it('identifies markup and the supplied stylesheet in simplified analysis', async () => {
    const graph = completed(
      await createPlaygroundAnalysis().analyze({
        html: '',
        css: '',
      }),
    )

    expect(graph.nodes).toEqual([
      expect.objectContaining({
        kind: 'document',
        label: 'index.html',
        documentParticipation: 'markup',
      }),
      expect.objectContaining({
        kind: 'document',
        label: 'styles.css',
        documentParticipation: 'included',
      }),
    ])
  })

  it('includes empty entry and imported stylesheets', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundStylesheet(workspace, 'empty.css')

    const analysis = createPlaygroundAnalysis()
    const initial = completed(await analysis.analyze(workspace))

    expect(initial.nodes).toContainEqual(
      expect.objectContaining({
        label: 'index.css',
        documentParticipation: 'included',
      }),
    )

    workspace = updatePlaygroundFile(workspace, 2, "@import './empty.css';")

    const graph = completed(await analysis.analyze(workspace))

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({
        label: 'empty.css',
        documentParticipation: 'included',
      }),
    )
  })

  it('distinguishes included and indexed-only stylesheets', async () => {
    const workspace = addPlaygroundStylesheet(createWorkspace(), 'experimental.css')

    const graph = completed(await createPlaygroundAnalysis().analyze(workspace))

    expect(
      graph.nodes
        .filter(({ kind }) => kind === 'document')
        .map(({ label, documentParticipation }) => ({
          label,
          documentParticipation,
        })),
    ).toEqual([
      { label: 'index.html', documentParticipation: 'markup' },
      { label: 'index.css', documentParticipation: 'included' },
      { label: 'buttons.css', documentParticipation: 'included' },
      { label: 'experimental.css', documentParticipation: 'indexed-only' },
    ])
  })

  it('includes transitively imported stylesheets', async () => {
    let workspace = addPlaygroundStylesheet(createWorkspace(), 'tokens.css')

    workspace = updatePlaygroundFile(
      workspace,
      3,
      "@import './tokens.css';\n.button { color: var(--accent); }",
    )

    workspace = updatePlaygroundFile(workspace, 4, ':root { --secondary: green; }')

    const graph = completed(await createPlaygroundAnalysis().analyze(workspace))

    const stylesheets = graph.nodes.filter(
      ({ documentParticipation }) => documentParticipation === 'included',
    )

    expect(stylesheets.map(({ label }) => label)).toEqual([
      'index.css',
      'buttons.css',
      'tokens.css',
    ])
  })

  it('deduplicates stylesheet participation across repeated imports', async () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './buttons.css';\n@import './buttons.css';",
    )

    const update = await createPlaygroundAnalysis().analyze(workspace)

    if (update.kind !== 'completed') {
      throw new Error('Expected completed playground analysis')
    }

    expect(update.result.includedStylesheetUris).toHaveLength(2)

    expect(update.result.includedStylesheetUris).toEqual(
      expect.arrayContaining(['playground:///index.css', 'playground:///buttons.css']),
    )

    const graph = buildPlaygroundDependencyGraph(update.result)

    expect(
      graph.nodes.filter(({ kind, label }) => kind === 'document' && label === 'buttons.css'),
    ).toHaveLength(1)
  })

  it('updates participation without changing document or occurrence identities', async () => {
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    const initial = completed(await analysis.analyze(workspace))

    const updated = updatePlaygroundFile(workspace, 2, ':root { --accent: blue; }')

    const graph = completed(await analysis.analyze(updated))

    const previousDocument = initial.nodes.find(
      ({ kind, label }) => kind === 'document' && label === 'buttons.css',
    )

    const currentDocument = graph.nodes.find(
      ({ kind, label }) => kind === 'document' && label === 'buttons.css',
    )

    expect(previousDocument?.documentParticipation).toBe('included')
    expect(currentDocument?.documentParticipation).toBe('indexed-only')
    expect(currentDocument?.id).toBe(previousDocument?.id)

    const occurrenceIds = (value: typeof graph) =>
      value.nodes
        .filter(
          ({ kind, location }) =>
            kind !== 'document' && location?.uri === 'playground:///buttons.css',
        )
        .map(({ id }) => id)

    expect(occurrenceIds(initial)).toHaveLength(2)
    expect(occurrenceIds(graph)).toEqual(occurrenceIds(initial))
    expect(graph.edges.filter(({ kind }) => kind === 'depends-on')).toHaveLength(1)
  })
})
