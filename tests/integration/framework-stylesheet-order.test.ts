import { describe, expect, it } from 'vitest'
import { getProjectStylesheetOrder } from '../../packages/core/src/index.js'
import {
  angularFixture,
  createFixtureProjectAnalyzer,
  dashboardFixture,
  reactFixture,
  svelteFixture,
  vueProjectFixture,
  type FixtureProject,
} from './helpers/fixture-project.js'

async function analyzeProject(project: FixtureProject) {
  const { analyzer } = createFixtureProjectAnalyzer(project)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Cross-framework stylesheet ordering evidence', () => {
  it.each([
    { project: dashboardFixture, document: 'index.html' },
    { project: dashboardFixture, document: 'settings.html' },
    { project: vueProjectFixture, document: 'Card.vue' },
    { project: reactFixture, document: 'App.tsx' },
    { project: reactFixture, document: 'components/StatusCard.tsx' },
    { project: angularFixture, document: 'App.ts' },
    { project: angularFixture, document: 'components/StatusCard.ts' },
    { project: svelteFixture, document: 'App.svelte' },
    { project: svelteFixture, document: 'components/StatusCard.svelte' },
  ])(
    'preserves ordering independently of registration order for $project.name/$document',
    async ({ project, document }) => {
      const original = await analyzeProject(project)
      const reversed = await analyzeProject({
        ...project,
        documents: [...project.documents].reverse(),
      })

      const documentUri = `file:///tests/fixtures/projects/${project.name}/${document}`
      const expected = getProjectStylesheetOrder(original, documentUri)
      const actual = getProjectStylesheetOrder(reversed, documentUri)

      expect(expected.status).not.toBe('unavailable')
      expect(expected.roots.length).toBeGreaterThan(0)
      expect(actual).toEqual(expected)
    },
  )

  it('preserves independent Angular component ownership throughout stylesheet ordering', async () => {
    const result = await analyzeProject(angularFixture)
    const documentUri = 'file:///tests/fixtures/projects/angular/components/StatusCard.ts'

    const order = getProjectStylesheetOrder(result, documentUri)
    const declarations = result.findings.components.declarations
    const card = declarations.find(({ name }) => name === 'StatusCard')
    const summary = declarations.find(({ name }) => name === 'StatusSummary')

    if (!card || !summary) {
      throw new Error('Expected independent component declarations')
    }

    expect(card.location).not.toEqual(summary.location)
    expect(order.status).toBe('complete')
    expect(order.roots).toHaveLength(3)
    expect(order.orderedStyles).toHaveLength(6)

    const expectedOwners = [card.location, card.location, summary.location]
    const references = order.roots.map((root, index) => {
      if (root.kind !== 'external' || root.analysis === undefined) {
        throw new Error('Expected analyzed external stylesheet occurrence')
      }

      const reference = root.relationship.resource.reference

      expect(reference.component).toEqual(expectedOwners[index])
      expect(reference.scopes).toEqual([{ kind: 'component', owner: expectedOwners[index] }])
      expect(root.analysis.reference).toEqual(reference)

      return root.analysis.reference
    })

    expect(references[0]).not.toEqual(references[2])

    for (const [index, reference] of references.entries()) {
      const imported = order.orderedStyles[index * 2]
      const external = order.orderedStyles[index * 2 + 1]

      if (imported?.kind !== 'imported' || external?.kind !== 'external') {
        throw new Error('Expected imported stylesheet before its external origin')
      }

      if (imported.analysis.origin.kind !== 'external') {
        throw new Error('Expected external stylesheet import origin')
      }

      expect(imported.analysis.origin.reference).toBe(reference)
      expect(external.analysis.reference).toBe(reference)
      expect(imported.analysis.importChain).toHaveLength(1)
      expect(imported.analysis.importChain[0]?.importerUri).toBe(external.analysis.targetUri)
      expect(imported.analysis.importChain[0]?.targetUri).toBe(imported.analysis.targetUri)
      expect(imported.analysis.targetUri.endsWith('/tokens.css')).toBe(true)

      for (const analysis of [imported.analysis, external.analysis]) {
        expect(analysis.result.rules.length).toBeGreaterThan(0)

        for (const rule of analysis.result.rules) {
          expect(rule.scopes).toEqual(reference.scopes)
        }
      }
    }
  })

  it.each([
    {
      project: vueProjectFixture,
      document: 'Card.vue',
      status: 'complete',
      roots: ['embedded', 'external'],
      ordered: [
        'imported:tokens.css',
        'imported:shared.css',
        'embedded:Card.vue',
        'imported:tokens.css',
        'external:card.css',
      ],
    },
    {
      project: reactFixture,
      document: 'App.tsx',
      status: 'incomplete',
      roots: ['external', 'external'],
      ordered: ['external:theme.css'],
    },
    {
      project: reactFixture,
      document: 'components/StatusCard.tsx',
      status: 'complete',
      roots: ['external'],
      ordered: ['external:Card.module.css'],
    },
    {
      project: angularFixture,
      document: 'App.ts',
      status: 'incomplete',
      roots: ['embedded', 'embedded', 'external'],
      ordered: ['imported:tokens.css', 'imported:shared.css', 'embedded:App.ts', 'embedded:App.ts'],
    },
    {
      project: angularFixture,
      document: 'components/StatusCard.ts',
      status: 'complete',
      roots: ['external', 'external', 'external'],
      ordered: [
        'imported:tokens.css',
        'external:card.css',
        'imported:tokens.css',
        'external:shared.css',
        'imported:tokens.css',
        'external:card.css',
      ],
    },
    {
      project: svelteFixture,
      document: 'App.svelte',
      status: 'incomplete',
      roots: ['embedded'],
      ordered: ['imported:tokens.css', 'imported:shared.css', 'embedded:App.svelte'],
    },
    {
      project: svelteFixture,
      document: 'components/StatusCard.svelte',
      status: 'complete',
      roots: ['embedded'],
      ordered: ['embedded:StatusCard.svelte'],
    },
  ])(
    'preserves authored stylesheet evidence for $project.name/$document',
    async ({ project, document, status, roots, ordered }) => {
      const result = await analyzeProject(project)
      const documentUri = `file:///tests/fixtures/projects/${project.name}/${document}`
      const order = getProjectStylesheetOrder(result, documentUri)

      expect(order.documentUri).toBe(documentUri)
      expect(order.status).toBe(status)
      expect(order.roots.map(({ kind }) => kind)).toEqual(roots)

      expect(
        order.orderedStyles.map((occurrence) => {
          const uri =
            occurrence.kind === 'embedded'
              ? occurrence.analysis.block.location.uri
              : occurrence.analysis.targetUri

          return `${occurrence.kind}:${uri.split('/').at(-1)}`
        }),
      ).toEqual(ordered)

      for (const root of order.roots) {
        if (root.kind === 'embedded') {
          expect(root.analysis.block.location.uri).toBe(documentUri)
          expect(result.effectiveEmbeddedStyles).toContain(root.analysis)
        } else {
          expect(root.relationship.importerUri).toBe(documentUri)
          expect(result.resourceRelationships).toContain(root.relationship)
        }
      }

      for (const occurrence of order.orderedStyles) {
        if (occurrence.kind === 'imported') {
          expect(occurrence.analysis.origin.importerUri).toBe(documentUri)
          expect(result.importedStyles).toContain(occurrence.analysis)
        } else if (occurrence.kind === 'external') {
          expect(occurrence.analysis.importerUri).toBe(documentUri)
          expect(result.externalStyles).toContain(occurrence.analysis)
        }
      }
    },
  )
})
