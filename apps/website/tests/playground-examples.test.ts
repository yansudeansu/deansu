import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import { buildPlaygroundDependencyGraph } from '../src/playground/dependency-graph.js'
import { presentPlaygroundExplorer } from '../src/playground/explorer-presentation.js'
import { loadPlaygroundExample, playgroundExampleFrameworks } from '../src/playground/examples.js'
import { getPlaygroundFiles } from '../src/playground/workspace.js'

describe('Playground Card examples', () => {
  it('provides an example for every supported framework', () => {
    expect(playgroundExampleFrameworks.map(({ value }) => value)).toEqual([
      'html',
      'vue',
      'react',
      'angular',
      'svelte',
    ])
  })

  it.each(playgroundExampleFrameworks)(
    'creates independent nested $label workspaces',
    async ({ value }) => {
      const first = await loadPlaygroundExample(value)
      const second = await loadPlaygroundExample(value)
      const files = getPlaygroundFiles(first)

      expect(first).toEqual(second)
      expect(first).not.toBe(second)
      expect(first.items).not.toBe(second.items)
      expect(new Set(first.items.map(({ id }) => id)).size).toBe(first.items.length)
      expect(new Set(files.map(({ uri }) => uri)).size).toBe(files.length)
      expect(files.every(({ parentId }) => parentId !== null)).toBe(true)

      const componentFiles = {
        html: ['card.css'],
        vue: ['Card.vue'],
        react: ['Card.tsx', 'card.css'],
        angular: ['card.component.ts', 'card.component.html', 'card.css'],
        svelte: ['Card.svelte'],
      }

      expect(
        files
          .filter(({ uri }) => uri.startsWith('playground:///src/components/'))
          .map(({ name }) => name)
          .sort(),
      ).toEqual([...componentFiles[value]].sort())

      expect(files.map(({ uri }) => uri)).toEqual(
        expect.arrayContaining([
          'playground:///styles/tokens.css',
          'playground:///styles/global.css',
        ]),
      )
    },
  )

  it.each(playgroundExampleFrameworks)(
    'discovers Card styling findings in $label',
    async ({ value }) => {
      const workspace = await loadPlaygroundExample(value)
      const update = await createPlaygroundAnalyzer({
        moduleStylesheetProfile: 'retained-static-imports',
      }).analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected updated example analysis')
      }

      const result = update.result

      expect(result.sourceDocuments).toHaveLength(getPlaygroundFiles(workspace).length)
      expect(result.status).toBe('complete')

      expect(result.findings.classes.definitions.map(({ name }) => name)).toEqual(
        expect.arrayContaining(['card', 'card-title', 'card-status']),
      )
      expect(
        result.findings.classes.references
          .filter((reference) => 'name' in reference)
          .map(({ name }) => name),
      ).toEqual(expect.arrayContaining(['card', 'card-title', 'card-status']))
      expect(result.findings.customProperties.definitions.map(({ name }) => name)).toEqual(
        expect.arrayContaining(['--card-spacing', '--card-color']),
      )
      expect(result.findings.customProperties.references.map(({ name }) => name)).toEqual(
        expect.arrayContaining(['--card-spacing', '--card-color']),
      )

      if (value !== 'html') {
        expect(result.findings.components.declarations.length).toBeGreaterThan(0)
      }

      if (value !== 'html') {
        expect(result.findings.components.references.length).toBeGreaterThan(0)
      } else {
        expect(result.findings.components.references).toEqual([])
      }

      if (value === 'angular') {
        expect(result.externalTemplates).toHaveLength(1)
        expect(result.findings.components.references.map(({ name }) => name)).toEqual(['app-card'])
      }

      const explorer = presentPlaygroundExplorer(result)
      const graph = buildPlaygroundDependencyGraph(result)
      const targets = presentPlaygroundCascade(result)

      const files = getPlaygroundFiles(workspace)
      const sourceUris = new Set(files.map(({ uri }) => uri))

      const classes = explorer.find(({ id }) => id === 'classes')
      const card = classes?.findings.find(({ id }) => id === 'card')

      expect(card?.sections.find(({ id }) => id === 'definitions')?.sources.length).toBeGreaterThan(
        0,
      )
      expect(card?.sections.find(({ id }) => id === 'references')?.sources.length).toBeGreaterThan(
        0,
      )

      for (const category of explorer) {
        for (const finding of category.findings) {
          for (const section of finding.sections) {
            for (const source of section.sources) {
              expect(sourceUris.has(source.documentUri)).toBe(true)
            }
          }
        }
      }

      const cardTarget = targets.find(({ label }) => label === 'article.card')

      expect(cardTarget?.source).toBeDefined()

      const color = cardTarget?.properties.find(({ name }) => name === 'color')

      expect(color?.declarations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            value: '#2457a6',
            kind: value === 'html' || value === 'react' ? 'leading' : 'neutral',
          }),
        ]),
      )

      if (value === 'html' || value === 'react') {
        expect(color?.declarations).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              value: '#222',
              kind: 'lower',
              reason: 'Lower specificity',
            }),
          ]),
        )
      } else {
        expect(color?.declarations.every(({ kind }) => kind === 'neutral')).toBe(true)
      }

      expect(graph.nodes.filter(({ kind }) => kind === 'document')).toHaveLength(files.length)

      for (const node of graph.nodes) {
        if (node.location) {
          expect(sourceUris.has(node.location.uri)).toBe(true)
        }
      }

      if (value !== 'html') {
        expect(explorer.find(({ id }) => id === 'components')).toBeDefined()
        expect(graph.nodes.some(({ kind }) => kind === 'component')).toBe(true)
      }

      if (value !== 'html') {
        expect(explorer.find(({ id }) => id === 'component-references')).toBeDefined()
        expect(graph.nodes.some(({ kind }) => kind === 'component-reference')).toBe(true)
      }

      if (value === 'vue' || value === 'svelte') {
        expect(graph.nodes.some(({ kind }) => kind === 'embedded-style')).toBe(true)
      }

      if (value === 'angular') {
        expect(cardTarget?.source?.documentUri).toBe(
          'playground:///src/components/card.component.html',
        )

        expect(graph.edges.some(({ kind }) => kind === 'external-template')).toBe(true)
        expect(graph.edges.some(({ kind }) => kind === 'external-style')).toBe(true)
      }
    },
  )
})
