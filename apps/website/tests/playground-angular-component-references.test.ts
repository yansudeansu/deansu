import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { buildPlaygroundDependencyGraph } from '../src/playground/dependency-graph.js'
import { presentPlaygroundExplorer } from '../src/playground/explorer-presentation.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

const componentContent = `
  import { Component } from '@angular/core'

  @Component({ template: '<app-inline />' })
  class InlineComponent {}

  @Component({ templateUrl: './shared.html' })
  class FirstComponent {}

  @Component({ templateUrl: './shared.html' })
  class SecondComponent {}
`

const templateContent = '<app-child />'

const componentUri = 'playground:///components.ts'
const templateUri = 'playground:///shared.html'

async function analyze() {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(workspace, null, 'components.ts', componentContent)

  workspace = addPlaygroundFile(workspace, null, 'shared.html', templateContent)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated Angular playground analysis')
  }

  expect(update.result.status).toBe('complete')

  return update.result
}

describe('Angular playground component references', () => {
  it('presents distinct authored reference occurrences in the Explorer', async () => {
    const categories = presentPlaygroundExplorer(await analyze())

    const references = categories.find(({ id }) => id === 'component-references')

    expect(references?.findings.map(({ label }) => label)).toEqual(['app-child', 'app-inline'])

    for (const finding of references?.findings ?? []) {
      const section = finding.sections.find(({ id }) => id === 'references')

      expect(section?.count).toBe(1)
      expect(section?.sources).toHaveLength(1)

      const source = section?.sources[0]

      if (!source || source.start === undefined || source.end === undefined) {
        throw new Error('Expected authored reference source')
      }

      const inline = finding.label === 'app-inline'
      const content = inline ? componentContent : templateContent

      expect(source.documentUri).toBe(inline ? componentUri : templateUri)
      expect(content.slice(source.start, source.end)).toBe('<' + finding.label + ' />')
    }
  })

  it('preserves independent component ownership in the Explorer', async () => {
    const categories = presentPlaygroundExplorer(await analyze())
    const components = categories.find(({ id }) => id === 'components')

    expect(components?.findings).toHaveLength(3)

    for (const component of components?.findings ?? []) {
      const section = component.sections.find(({ id }) => id === 'components')

      expect(section?.label).toBe('Authored component references')
      expect(section?.count).toBe(1)
      expect(section?.sources).toHaveLength(1)

      const source = section?.sources[0]

      if (!source || source.start === undefined || source.end === undefined) {
        throw new Error('Expected owned component reference source')
      }

      const inline = component.label === 'InlineComponent'
      const name = inline ? 'app-inline' : 'app-child'
      const content = inline ? componentContent : templateContent

      expect(source.context).toBe(name)
      expect(source.documentUri).toBe(inline ? componentUri : templateUri)
      expect(content.slice(source.start, source.end)).toBe(name)
    }
  })

  it('represents authored references without inventing resolved targets', async () => {
    const graph = buildPlaygroundDependencyGraph(await analyze())

    const components = graph.nodes.filter(({ kind }) => kind === 'component')
    const references = graph.nodes.filter(({ kind }) => kind === 'component-reference')

    expect(components.map(({ label }) => label).sort()).toEqual([
      'FirstComponent',
      'InlineComponent',
      'SecondComponent',
    ])

    expect(references.map(({ label }) => label).sort()).toEqual(['app-child', 'app-inline'])

    expect(graph.edges.filter(({ kind }) => kind === 'references')).toHaveLength(3)

    expect(graph.edges.filter(({ source }) => references.some(({ id }) => id === source))).toEqual(
      [],
    )
  })

  it('connects shared external references to both component owners', async () => {
    const graph = buildPlaygroundDependencyGraph(await analyze())

    const reference = graph.nodes.find(
      ({ kind, label }) => kind === 'component-reference' && label === 'app-child',
    )

    expect(reference).toBeDefined()

    const owners = graph.edges
      .filter(({ kind, target }) => kind === 'references' && target === reference?.id)
      .map(({ source }) => graph.nodes.find(({ id }) => id === source)?.label)
      .sort()

    expect(owners).toEqual(['FirstComponent', 'SecondComponent'])
  })

  it('preserves original TypeScript and HTML reference name locations in the Graph', async () => {
    const graph = buildPlaygroundDependencyGraph(await analyze())

    const references = graph.nodes.filter(({ kind }) => kind === 'component-reference')

    expect(references).toHaveLength(2)

    for (const reference of references) {
      const location = reference.location

      if (!location) {
        throw new Error('Expected component reference location')
      }

      const inline = reference.label === 'app-inline'
      const content = inline ? componentContent : templateContent

      expect(location.uri).toBe(inline ? componentUri : templateUri)

      expect(content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        reference.label,
      )
    }
  })
})
