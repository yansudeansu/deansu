import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'
import {
  buildPlaygroundDependencyGraph,
  type PlaygroundDependencyGraph,
} from '../src/playground/dependency-graph.js'

async function analyze(html: string, css: string) {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html><html><head><title>Example</title></head><body>${html}</body></html>`,
  )

  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return update.result
}

function expectValidGraph(graph: PlaygroundDependencyGraph): void {
  const nodeIds = new Set(graph.nodes.map(({ id }) => id))
  const edgeIds = new Set(graph.edges.map(({ id }) => id))

  expect(nodeIds.size).toBe(graph.nodes.length)
  expect(edgeIds.size).toBe(graph.edges.length)

  expect(
    graph.edges.every(({ source, target }) => nodeIds.has(source) && nodeIds.has(target)),
  ).toBe(true)
}

describe('Playground dependency graph scalability', () => {
  it('groups many class occurrences without pairwise graph edges', async () => {
    const result = await analyze(
      '<div class="shared"></div>'.repeat(1000),
      '.shared {}'.repeat(100),
    )

    const graph = buildPlaygroundDependencyGraph(result)

    expect(result.findings.classes.definitions).toHaveLength(100)
    expect(result.findings.classes.references).toHaveLength(1000)

    expect(graph.nodes.filter(({ kind }) => kind === 'class')).toHaveLength(1)

    expect(graph.nodes.filter(({ kind }) => kind === 'class-definition')).toHaveLength(100)

    expect(graph.nodes.filter(({ kind }) => kind === 'class-reference')).toHaveLength(1000)

    expect(graph.edges.filter(({ kind }) => kind === 'defines')).toHaveLength(100)

    expect(graph.edges.filter(({ kind }) => kind === 'references')).toHaveLength(1000)

    expect(graph.nodes).toHaveLength(1103)
    expect(graph.edges).toHaveLength(2200)

    expectValidGraph(graph)
  })

  it('preserves independent symbols across a large source document', async () => {
    const count = 500

    const html = Array.from(
      { length: count },
      (_, index) => `<div class="item-${index}"></div>`,
    ).join('\n')

    const css = Array.from({ length: count }, (_, index) => `.item-${index} {}`).join('\n')

    const result = await analyze(html, css)
    const graph = buildPlaygroundDependencyGraph(result)

    expect(graph.nodes.filter(({ kind }) => kind === 'class')).toHaveLength(count)

    expect(graph.nodes).toHaveLength(count * 3 + 2)
    expect(graph.edges).toHaveLength(count * 4)

    const nodes = new Map(graph.nodes.map((node) => [node.id, node]))

    for (const edge of graph.edges) {
      if (edge.kind === 'defines' || edge.kind === 'references') {
        expect(nodes.get(edge.source)?.label).toBe(nodes.get(edge.target)?.label)
      }
    }

    expectValidGraph(graph)
    expect(buildPlaygroundDependencyGraph(result)).toEqual(graph)
  })

  it('preserves a long custom property dependency chain', async () => {
    const count = 250

    const declarations = Array.from({ length: count }, (_, index) =>
      index === 0 ? '--token-0: blue;' : `--token-${index}: var(--token-${index - 1});`,
    ).join('\n')

    const result = await analyze('', `:root { ${declarations} }`)
    const graph = buildPlaygroundDependencyGraph(result)

    const uses = graph.edges.filter(({ kind }) => kind === 'uses')
    const dependencies = graph.edges.filter(({ kind }) => kind === 'depends-on')

    expect(uses).toHaveLength(count - 1)
    expect(dependencies).toHaveLength(count - 1)

    expect(dependencies.some(({ potentialCycle }) => potentialCycle)).toBe(false)

    const usesBySource = new Map(uses.map(({ source, target }) => [source, target]))

    const dependenciesBySource = new Map(dependencies.map(({ source, target }) => [source, target]))

    const start = graph.nodes.find(
      ({ kind, label }) =>
        kind === 'custom-property-definition' && label === `--token-${count - 1}`,
    )

    const end = graph.nodes.find(
      ({ kind, label }) => kind === 'custom-property-definition' && label === '--token-0',
    )

    expect(start).toBeDefined()
    expect(end).toBeDefined()

    let current = start?.id
    const visited = new Set<string>()

    while (current !== undefined && !visited.has(current)) {
      visited.add(current)

      const reference = usesBySource.get(current)

      if (reference === undefined) {
        break
      }

      current = dependenciesBySource.get(reference)
    }

    expect(current).toBe(end?.id)
    expect(visited.size).toBe(count)

    expectValidGraph(graph)
  })
})
