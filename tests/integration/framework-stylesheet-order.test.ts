import { describe, expect, it } from 'vitest'
import { getProjectStylesheetOrder } from '../../packages/core/src/index.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { explainContextualPriority } from '../../packages/core/src/contextual-priority-explanation.js'
import { formatContextualExplanationEnglish } from '../../packages/core/src/contextual-explanation-english.js'
import { isContextualExplanationFamily } from '../../packages/core/src/contextual-explanation.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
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

describe('React authored stylesheet ordering safeguards', () => {
  it('does not establish runtime priority from complete authored CSS imports', async () => {
    const name = 'react-authored-stylesheet-order'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.tsx`

    const project: FixtureProject = {
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'typescriptreact',
          content: `
            import './first.css'
            import './second.css'

            export function App() {
              return <div className="card">Card</div>
            }
          `,
        },
        {
          uri: `${rootUri}first.css`,
          languageId: 'css',
          content: '.card { color: red; }',
        },
        {
          uri: `${rootUri}second.css`,
          languageId: 'css',
          content: '.card { color: blue; }',
        },
      ],
    }

    async function contextual(fixture: FixtureProject) {
      const result = await analyzeProject(fixture)
      const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
      const associations = collectContextualStylesheets(result, contexts)
      const association = associations.find(({ context }) => context.documentUri === documentUri)

      if (!association) {
        throw new Error('Expected React markup context')
      }

      const target = collectMarkupTargets(association.context).find(
        ({ element }) => element.tagName === 'div',
      )

      if (!target) {
        throw new Error('Expected React markup target')
      }

      const ranking = rankContextualPropertyDeclarations(
        target,
        association,
        'color',
        result.componentStyleBoundaries,
        result,
      )

      return { association, ranking }
    }

    const { association, ranking } = await contextual(project)
    const reversed = await contextual({
      ...project,
      documents: [...project.documents].reverse(),
    })

    expect(association.order.status).toBe('complete')
    expect(association.occurrences).toHaveLength(2)
    expect(association.occurrences.map(({ authoredIndex }) => authoredIndex)).toEqual([0, 1])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.status).toBe('uncertain')
    expect(ranking.stylesheetOrder).toBe(association.order)
    expect(ranking.stylesheetOrder.limitations).toEqual([])
    expect(ranking.orderLimitations).toEqual([
      {
        reason: 'runtime-order-unavailable',
        context: association.context,
      },
    ])

    const limitation = ranking.orderLimitations[0]

    if (limitation?.reason !== 'runtime-order-unavailable') {
      throw new Error('Expected runtime ordering limitation')
    }

    expect(limitation.context).toBe(association.context)
    expect(Object.isFrozen(ranking.orderLimitations)).toBe(true)
    expect(Object.isFrozen(limitation)).toBe(true)

    const candidates = [
      ...(ranking.leading ? [ranking.leading] : []),
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.conditional,
      ...ranking.uncertain,
      ...ranking.unsupported,
    ]

    expect(candidates).toHaveLength(2)
    expect(new Set(candidates.map(({ key }) => key)).size).toBe(2)

    expect(candidates.map(({ declaration }) => declaration.location.uri).sort()).toEqual([
      `${rootUri}first.css`,
      `${rootUri}second.css`,
    ])

    expect(candidates.map(({ declaration }) => declaration.value.trim()).sort()).toEqual([
      'blue',
      'red',
    ])

    for (const candidate of candidates) {
      if (candidate.kind !== 'stylesheet') {
        throw new Error('Expected stylesheet declaration candidate')
      }

      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])
      expect(candidate.selector.provenance.kind).toBe('authored')
    }

    expect(reversed.association.order).toEqual(association.order)
    expect(reversed.ranking).toEqual(ranking)
  })
})

describe('Angular authored stylesheet ordering safeguards', () => {
  it('does not establish runtime priority from complete component stylesheet ordering', async () => {
    const name = 'angular-authored-stylesheet-order'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.ts`

    const project: FixtureProject = {
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'typescript',
          content: `
            import { Component } from '@angular/core'

            @Component({
              selector: 'app-root',
              template: '<div class="card">Card</div>',
              styleUrls: ['./first.css', './second.css'],
            })
            export class App {}
          `,
        },
        {
          uri: `${rootUri}first.css`,
          languageId: 'css',
          content: '.card { color: red; }',
        },
        {
          uri: `${rootUri}second.css`,
          languageId: 'css',
          content: '.card { color: blue; }',
        },
      ],
    }

    const result = await analyzeProject(project)
    const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
    const associations = collectContextualStylesheets(result, contexts)
    const association = associations.find(({ context }) => context.documentUri === documentUri)

    if (!association) {
      throw new Error('Expected Angular markup context')
    }

    const target = collectMarkupTargets(association.context).find(
      ({ element }) => element.tagName === 'div',
    )

    if (!target) {
      throw new Error('Expected Angular markup target')
    }

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      result.componentStyleBoundaries,
      result,
    )

    expect(association.order.status).toBe('complete')
    expect(association.occurrences).toHaveLength(2)
    expect(association.occurrences.map(({ authoredIndex }) => authoredIndex)).toEqual([0, 1])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.status).toBe('uncertain')
    expect(ranking.stylesheetOrder).toBe(association.order)
    expect(ranking.stylesheetOrder.limitations).toEqual([])
    expect(ranking.orderLimitations).toEqual([
      {
        reason: 'runtime-order-unavailable',
        context: association.context,
      },
    ])

    const limitation = ranking.orderLimitations[0]

    if (limitation?.reason !== 'runtime-order-unavailable') {
      throw new Error('Expected runtime ordering limitation')
    }

    expect(limitation.context).toBe(association.context)
    expect(Object.isFrozen(ranking.orderLimitations)).toBe(true)
    expect(Object.isFrozen(limitation)).toBe(true)

    const explanations = explainContextualPriority(target, ranking)
    const orderingExplanations = explanations.filter(
      ({ reason }) => reason.family === 'ordering-limitation',
    )

    expect(orderingExplanations).toHaveLength(1)

    const explanation = orderingExplanations[0]

    if (!explanation || !isContextualExplanationFamily(explanation, 'ordering-limitation')) {
      throw new Error('Expected ordering limitation explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      'Cascade ordering for "color" cannot be fully established because runtime stylesheet order is unavailable from the authored information.',
    )

    expect(orderingExplanations[0]).toMatchObject({
      reason: {
        family: 'ordering-limitation',
        code: 'runtime-order-unavailable',
      },
      parameters: {
        property: 'color',
        status: 'uncertain',
        orderEstablished: false,
        stylesheetOrderStatus: 'complete',
      },
    })

    const evidence = orderingExplanations[0]?.evidence.find(
      (item) => item.kind === 'contextual-order',
    )

    expect(evidence).toBeDefined()
    expect(evidence?.limitation).toBe(limitation)
    expect(explanations[0]?.evidence.find((item) => item.kind === 'contextual-order')).toBe(
      evidence,
    )
    expect(Object.isFrozen(evidence)).toBe(true)

    const candidates = [
      ...(ranking.leading ? [ranking.leading] : []),
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.conditional,
      ...ranking.uncertain,
      ...ranking.unsupported,
    ]

    expect(candidates).toHaveLength(2)
    expect(new Set(candidates.map(({ key }) => key)).size).toBe(2)

    expect(candidates.map(({ declaration }) => declaration.location.uri).sort()).toEqual([
      `${rootUri}first.css`,
      `${rootUri}second.css`,
    ])

    expect(candidates.map(({ declaration }) => declaration.value.trim()).sort()).toEqual([
      'blue',
      'red',
    ])

    for (const candidate of candidates) {
      if (candidate.kind !== 'stylesheet') {
        throw new Error('Expected Angular stylesheet declaration candidate')
      }

      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])
      expect(candidate.selector.provenance.kind).toBe('authored')
      expect(candidate.rule.scopes).toEqual(
        expect.arrayContaining([expect.objectContaining({ kind: 'component' })]),
      )
    }
  })
})

describe('Vue authored stylesheet ordering safeguards', () => {
  it('does not establish runtime priority from complete scoped stylesheet ordering', async () => {
    const name = 'vue-authored-stylesheet-order'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.vue`

    const project: FixtureProject = {
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'vue',
          content: `
            <template>
              <div class="card">Card</div>
            </template>

            <style scoped src="./first.css"></style>
            <style scoped src="./second.css"></style>
          `,
        },
        {
          uri: `${rootUri}first.css`,
          languageId: 'css',
          content: '.card { color: red; }',
        },
        {
          uri: `${rootUri}second.css`,
          languageId: 'css',
          content: '.card { color: blue; }',
        },
      ],
    }

    const result = await analyzeProject(project)
    const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
    const associations = collectContextualStylesheets(result, contexts)
    const association = associations.find(({ context }) => context.documentUri === documentUri)

    if (!association) {
      throw new Error('Expected Vue markup context')
    }

    const target = collectMarkupTargets(association.context).find(
      ({ element }) => element.tagName === 'div',
    )

    if (!target) {
      throw new Error('Expected Vue markup target')
    }

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      result.componentStyleBoundaries,
      result,
    )

    expect(association.order.status).toBe('complete')
    expect(association.occurrences).toHaveLength(2)
    expect(association.occurrences.map(({ authoredIndex }) => authoredIndex)).toEqual([0, 1])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.status).toBe('uncertain')
    expect(ranking.stylesheetOrder).toBe(association.order)
    expect(ranking.stylesheetOrder.limitations).toEqual([])
    expect(ranking.orderLimitations).toEqual([
      {
        reason: 'runtime-order-unavailable',
        context: association.context,
      },
    ])

    const limitation = ranking.orderLimitations[0]

    if (limitation?.reason !== 'runtime-order-unavailable') {
      throw new Error('Expected runtime ordering limitation')
    }

    expect(limitation.context).toBe(association.context)
    expect(Object.isFrozen(ranking.orderLimitations)).toBe(true)
    expect(Object.isFrozen(limitation)).toBe(true)

    const candidates = [
      ...(ranking.leading ? [ranking.leading] : []),
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.conditional,
      ...ranking.uncertain,
      ...ranking.unsupported,
    ]

    expect(candidates).toHaveLength(2)
    expect(new Set(candidates.map(({ key }) => key)).size).toBe(2)

    expect(candidates.map(({ declaration }) => declaration.location.uri).sort()).toEqual([
      `${rootUri}first.css`,
      `${rootUri}second.css`,
    ])

    expect(candidates.map(({ declaration }) => declaration.value.trim()).sort()).toEqual([
      'blue',
      'red',
    ])

    for (const candidate of candidates) {
      if (candidate.kind !== 'stylesheet') {
        throw new Error('Expected Vue stylesheet declaration candidate')
      }

      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])
      expect(candidate.selector.provenance.kind).toBe('authored')
      expect(candidate.rule.scopes).toEqual(
        expect.arrayContaining([expect.objectContaining({ kind: 'component' })]),
      )
    }
  })
})

describe('Svelte authored stylesheet ordering safeguards', () => {
  it('does not establish runtime priority from imported and embedded stylesheets', async () => {
    const name = 'svelte-authored-stylesheet-order'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.svelte`

    const project: FixtureProject = {
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'svelte',
          content: `
            <script>
              import './shared.css'
            </script>

            <div class="card">Card</div>

            <style>
              .card { color: blue; }
            </style>
          `,
        },
        {
          uri: `${rootUri}shared.css`,
          languageId: 'css',
          content: '.card { color: red; }',
        },
      ],
    }

    const result = await analyzeProject(project)
    const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
    const associations = collectContextualStylesheets(result, contexts)
    const association = associations.find(({ context }) => context.documentUri === documentUri)

    if (!association) {
      throw new Error('Expected Svelte markup context')
    }

    const target = collectMarkupTargets(association.context).find(
      ({ element }) => element.tagName === 'div',
    )

    if (!target) {
      throw new Error('Expected Svelte markup target')
    }

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      result.componentStyleBoundaries,
      result,
    )

    expect(association.order.status).toBe('complete')
    expect(association.occurrences).toHaveLength(2)
    expect(association.occurrences.map(({ authoredIndex }) => authoredIndex)).toEqual([0, 1])

    expect(ranking.orderEstablished).toBe(false)
    expect(ranking.status).toBe('uncertain')
    expect(ranking.stylesheetOrder).toBe(association.order)
    expect(ranking.stylesheetOrder.limitations).toEqual([])
    expect(ranking.orderLimitations).toEqual([
      {
        reason: 'runtime-order-unavailable',
        context: association.context,
      },
    ])

    const limitation = ranking.orderLimitations[0]

    if (limitation?.reason !== 'runtime-order-unavailable') {
      throw new Error('Expected runtime ordering limitation')
    }

    expect(limitation.context).toBe(association.context)
    expect(Object.isFrozen(ranking.orderLimitations)).toBe(true)
    expect(Object.isFrozen(limitation)).toBe(true)

    const candidates = [
      ...(ranking.leading ? [ranking.leading] : []),
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.conditional,
      ...ranking.uncertain,
      ...ranking.unsupported,
    ]

    expect(candidates).toHaveLength(2)
    expect(new Set(candidates.map(({ key }) => key)).size).toBe(2)

    expect(candidates.map(({ declaration }) => declaration.location.uri).sort()).toEqual([
      documentUri,
      `${rootUri}shared.css`,
    ])

    expect(candidates.map(({ declaration }) => declaration.value.trim()).sort()).toEqual([
      'blue',
      'red',
    ])

    for (const candidate of candidates) {
      if (candidate.kind !== 'stylesheet') {
        throw new Error('Expected Svelte stylesheet declaration candidate')
      }

      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])
      expect(candidate.selector.provenance.kind).toBe('authored')

      const embedded = candidate.declaration.location.uri === documentUri

      expect(candidate.declaration.value.trim()).toBe(embedded ? 'blue' : 'red')
      expect(candidate.rule.scopes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: embedded ? 'component' : 'global' }),
        ]),
      )
    }
  })
})
