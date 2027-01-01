import { describe, expect, it } from 'vitest'
import { evaluateContextualRuleApplicability } from '../../packages/core/src/contextual-applicability.js'
import { explainContextualApplicability } from '../../packages/core/src/contextual-applicability-explanation.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { explainContextualPriority } from '../../packages/core/src/contextual-priority-explanation.js'
import {
  getContextualExplanationConcepts,
  getContextualExplanationEducationalReferences,
} from '../../packages/core/src/contextual-explanation-concepts.js'
import { getContextualEducationalReferences } from '../../packages/core/src/contextual-educational-references.js'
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

const specificityCss = `
.card { color: red }
.card.card { color: blue }
`

interface EducationalFixture {
  readonly name: string
  readonly project: FixtureProject
  readonly document: string
  readonly markup: string
  readonly externalStylesheet?: string
}

interface SpecificityFixture extends EducationalFixture {
  readonly expectedStatus: 'established' | 'uncertain'
  readonly hasPriorityDecision: boolean
}

const specificityFixtures: readonly SpecificityFixture[] = [
  {
    name: 'HTML',
    expectedStatus: 'established',
    hasPriorityDecision: true,
    project: dashboardFixture,
    document: 'index.html',
    markup: `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="./educational.css">
  </head>
  <body>
    <p class="card">Card</p>
  </body>
</html>`,
    externalStylesheet: specificityCss,
  },
  {
    name: 'React',
    expectedStatus: 'uncertain',
    hasPriorityDecision: false,
    project: reactFixture,
    document: 'App.tsx',
    markup: `
import './educational.css'

export default function App() {
  return <p className="card">Card</p>
}
`,
    externalStylesheet: specificityCss,
  },
  {
    name: 'Angular',
    expectedStatus: 'uncertain',
    hasPriorityDecision: false,
    project: angularFixture,
    document: 'App.ts',
    markup: `
import { Component } from '@angular/core'

@Component({
  selector: 'app-root',
  template: '<p class="card">Card</p>',
  styles: [${JSON.stringify(specificityCss)}],
})
export class App {}
`,
  },
  {
    name: 'Vue',
    expectedStatus: 'uncertain',
    hasPriorityDecision: true,
    project: vueProjectFixture,
    document: 'Card.vue',
    markup: `
<template>
  <p class="card">Card</p>
</template>

<style scoped>
${specificityCss}
</style>
`,
  },
  {
    name: 'Svelte',
    expectedStatus: 'uncertain',
    hasPriorityDecision: true,
    project: svelteFixture,
    document: 'App.svelte',
    markup: `
<p class="card">Card</p>

<style>
${specificityCss}
</style>
`,
  },
]

async function analyzeEducationalFixture(scenario: EducationalFixture) {
  const document = scenario.project.documents.find(({ uri }) =>
    uri.endsWith(`/${scenario.document}`),
  )

  if (!document) {
    throw new Error(`Expected fixture document for ${scenario.name}`)
  }

  const directory = document.uri.slice(0, document.uri.lastIndexOf('/') + 1)

  const fixture: FixtureProject = {
    ...scenario.project,
    documents: [
      {
        ...document,
        content: scenario.markup,
      },
      ...(scenario.externalStylesheet === undefined
        ? []
        : [
            {
              uri: directory + 'educational.css',
              languageId: 'css' as const,
              content: scenario.externalStylesheet,
            },
          ]),
    ],
  }

  const { analyzer } = createFixtureProjectAnalyzer(fixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  const project = update.result
  const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)

  const associations = collectContextualStylesheets(project, contexts)

  const candidates = associations
    .filter(({ context }) => context.documentUri === document.uri)
    .flatMap((association) =>
      collectMarkupTargets(association.context)
        .filter(({ element }) => element.tagName === 'p')
        .map((target) => ({ association, target })),
    )

  expect(candidates).toHaveLength(1)

  const candidate = candidates[0]

  if (!candidate) {
    throw new Error(`Expected markup target for ${scenario.name}`)
  }

  return {
    project,
    ...candidate,
  }
}

describe('Cross-framework educational reference consistency', () => {
  it.each(specificityFixtures)(
    'preserves evidence-aware educational references in $name',
    async (scenario) => {
      const { project, association, target } = await analyzeEducationalFixture(scenario)

      expect(association.occurrences).toHaveLength(1)

      const ranking = rankContextualPropertyDeclarations(
        target,
        association,
        'color',
        project.componentStyleBoundaries,
        project,
      )

      expect(ranking.stylesheetOrder.status).toBe('complete')
      expect(ranking.status).toBe(scenario.expectedStatus)
      expect(ranking.orderEstablished).toBe(scenario.expectedStatus === 'established')

      const explanations = explainContextualPriority(target, ranking)
      const summaries = explanations.filter(({ reason }) => reason.family === 'ranking')

      expect(summaries).toHaveLength(1)

      const summary = summaries[0]

      if (!summary) {
        throw new Error('Expected ranking explanation')
      }

      expect(summary.reason.code).toBe(scenario.expectedStatus)
      expect(getContextualExplanationConcepts(summary)).toEqual(['css.cascade'])
      expect(getContextualExplanationEducationalReferences(summary)).toEqual(
        getContextualEducationalReferences('css.cascade'),
      )

      const ordering = explanations.filter(({ reason }) => reason.family === 'ordering-limitation')

      if (scenario.expectedStatus === 'uncertain') {
        expect(ranking.orderLimitations.map(({ reason }) => reason)).toEqual([
          'runtime-order-unavailable',
        ])

        expect(ordering).toHaveLength(1)

        const limitation = ordering[0]

        if (!limitation) {
          throw new Error('Expected runtime ordering limitation')
        }

        expect(limitation.reason.code).toBe('runtime-order-unavailable')
        expect(getContextualExplanationConcepts(limitation)).toEqual([])
        expect(getContextualExplanationEducationalReferences(limitation)).toEqual([])
      } else {
        expect(ranking.orderLimitations).toEqual([])
        expect(ordering).toEqual([])
      }

      const priority = explanations.filter(({ reason }) => reason.family === 'priority')

      if (!scenario.hasPriorityDecision) {
        expect(ranking.leading).toBeUndefined()
        expect(ranking.lowerPriority).toEqual([])
        expect(priority).toEqual([])

        expect(
          ranking.uncertain.map((candidate) => {
            if (candidate.kind !== 'stylesheet') {
              throw new Error('Expected uncertain stylesheet candidate')
            }

            return {
              specificity: candidate.selector.specificity,
              applicability: candidate.applicability.outcome,
              limitations: candidate.priorityLimitations,
            }
          }),
        ).toEqual([
          {
            specificity: [0, 1, 0],
            applicability: 'uncertain',
            limitations: [],
          },
          {
            specificity: [0, 2, 0],
            applicability: 'uncertain',
            limitations: [],
          },
        ])

        expect(explanations.flatMap(getContextualExplanationConcepts)).not.toContain(
          'css.specificity',
        )

        return
      }

      expect(ranking.leading?.kind).toBe('stylesheet')
      expect(ranking.uncertain).toEqual([])
      expect(ranking.lowerPriority.map(({ reason }) => reason)).toEqual(['specificity'])

      expect(priority).toHaveLength(1)

      const explanation = priority[0]

      if (!explanation) {
        throw new Error('Expected specificity explanation')
      }

      expect(explanation.reason.code).toBe('specificity')

      const concepts = getContextualExplanationConcepts(explanation)
      const references = getContextualExplanationEducationalReferences(explanation)
      const expected = getContextualEducationalReferences('css.specificity')

      expect(expected.length).toBeGreaterThan(0)
      expect(concepts).toEqual(['css.specificity'])
      expect(references).toEqual(expected)
    },
  )
})

describe('Framework-specific educational reference relevance', () => {
  it.each([
    {
      name: 'HTML',
      attribute: 'class="other"',
      classConcept: 'html.class-attribute',
      scopeConcept: 'html.stylesheet-link',
    },
    {
      name: 'React',
      attribute: 'className="other"',
      classConcept: 'react.class-name',
      scopeConcept: undefined,
    },
    {
      name: 'Angular',
      attribute: '[class.card]="false"',
      classConcept: 'angular.class-binding',
      scopeConcept: 'angular.view-encapsulation',
    },
    {
      name: 'Vue',
      attribute: ':class="{ card: false }"',
      classConcept: 'vue.class-binding',
      scopeConcept: 'vue.scoped-css',
    },
    {
      name: 'Svelte',
      attribute: 'class:card={false}',
      classConcept: 'svelte.class-binding',
      scopeConcept: 'svelte.scoped-styles',
    },
  ] as const)(
    'associates class and stylesheet semantics only where relevant in $name',
    async (scenario) => {
      const base = specificityFixtures.find(({ name }) => name === scenario.name)

      if (!base) {
        throw new Error('Expected base educational fixture')
      }

      const originalAttribute = scenario.name === 'React' ? 'className="card"' : 'class="card"'

      expect(base.markup).toContain(originalAttribute)

      const fixture: EducationalFixture = {
        ...base,
        markup: base.markup
          .replace(originalAttribute, scenario.attribute)
          .replace('.card.card', 'p'),
        ...(base.externalStylesheet === undefined
          ? {}
          : {
              externalStylesheet: base.externalStylesheet.replace('.card.card', 'p'),
            }),
      }

      const { project, association, target } = await analyzeEducationalFixture(fixture)

      expect(association.occurrences).toHaveLength(1)

      const results = association.occurrences.flatMap((occurrence) =>
        occurrence.occurrence.analysis.result.rules.flatMap((rule) =>
          evaluateContextualRuleApplicability(
            target,
            occurrence,
            rule,
            project.componentStyleBoundaries,
          ).map((applicability) => ({
            applicability,
            explanation: explainContextualApplicability(target, occurrence, applicability),
          })),
        ),
      )

      expect(results).toHaveLength(2)

      const [classResult, tagResult] = results

      if (!classResult || !tagResult) {
        throw new Error('Expected class and tag selector explanations')
      }

      expect(classResult.applicability.selector.specificity).toEqual([0, 1, 0])
      expect(tagResult.applicability.selector.specificity).toEqual([0, 0, 1])

      const expectedClassMatch = scenario.name === 'Angular' ? 'uncertain' : 'no-match'

      expect(classResult.applicability.selectorMatch).toBe(expectedClassMatch)
      expect(classResult.applicability.outcome).toBe(expectedClassMatch)
      const expectedTagMatch = scenario.name === 'Angular' ? 'uncertain' : 'match'

      expect(tagResult.applicability.selectorMatch).toBe(expectedTagMatch)

      const classConcepts = getContextualExplanationConcepts(classResult.explanation)
      const tagConcepts = getContextualExplanationConcepts(tagResult.explanation)

      const classReferences = getContextualExplanationEducationalReferences(classResult.explanation)
      const tagReferences = getContextualExplanationEducationalReferences(tagResult.explanation)

      const expectedClassReferences = getContextualEducationalReferences(scenario.classConcept)

      expect(classConcepts).toContain(scenario.classConcept)
      expect(expectedClassReferences.length).toBeGreaterThan(0)
      expect(classReferences).toEqual(expect.arrayContaining([...expectedClassReferences]))

      const bindingConcepts = [
        'html.class-attribute',
        'react.class-name',
        'angular.class-binding',
        'vue.class-binding',
        'svelte.class-binding',
      ] as const

      for (const concept of bindingConcepts) {
        expect(classConcepts.includes(concept)).toBe(concept === scenario.classConcept)
        expect(tagConcepts).not.toContain(concept)
      }

      const scopeConcepts = [
        'html.stylesheet-link',
        'angular.view-encapsulation',
        'vue.scoped-css',
        'svelte.scoped-styles',
      ] as const

      for (const concept of scopeConcepts) {
        const expected = concept === scenario.scopeConcept

        expect(classConcepts.includes(concept)).toBe(expected)
        expect(tagConcepts.includes(concept)).toBe(expected)
      }

      if (scenario.scopeConcept !== undefined) {
        const expectedScopeReferences = getContextualEducationalReferences(scenario.scopeConcept)

        expect(expectedScopeReferences.length).toBeGreaterThan(0)
        expect(classReferences).toEqual(expect.arrayContaining([...expectedScopeReferences]))
        expect(tagReferences).toEqual(expect.arrayContaining([...expectedScopeReferences]))
      }
    },
  )
})

describe('Educational references for explicit framework selector boundaries', () => {
  it.each([
    {
      name: 'Angular',
      framework: 'angular',
      selector: ':host',
      boundary: 'host',
      concept: 'angular.host-selectors',
    },
    {
      name: 'Angular',
      framework: 'angular',
      selector: ':host-context(.layout) .card',
      boundary: 'host-context',
      concept: 'angular.host-selectors',
    },
    {
      name: 'Angular',
      framework: 'angular',
      selector: '::ng-deep .card',
      boundary: 'deep',
      concept: 'angular.deep-selectors',
    },
    {
      name: 'Vue',
      framework: 'vue',
      selector: ':deep(.card)',
      boundary: 'deep',
      concept: 'vue.deep-selectors',
    },
    {
      name: 'Vue',
      framework: 'vue',
      selector: ':global(.card)',
      boundary: 'global',
      concept: 'vue.global-selectors',
    },
    {
      name: 'Vue',
      framework: 'vue',
      selector: ':slotted(.card)',
      boundary: 'slotted',
      concept: 'vue.slotted-selectors',
    },
    {
      name: 'Svelte',
      framework: 'svelte',
      selector: ':global(.card)',
      boundary: 'global',
      concept: 'svelte.global-selectors',
    },
  ] as const)('preserves relevance for $name $selector', async (scenario) => {
    const base = specificityFixtures.find(({ name }) => name === scenario.name)

    if (!base) {
      throw new Error('Expected base educational fixture')
    }

    function replaceRules(content: string): string {
      expect(content).toContain('.card { color: red }')
      expect(content).toContain('.card.card { color: blue }')

      return content
        .replace('.card { color: red }', `${scenario.selector} { color: red }`)
        .replace('.card.card { color: blue }', 'p { color: blue }')
    }

    const fixture: EducationalFixture = {
      ...base,
      markup: replaceRules(base.markup),
    }

    const { project, association, target } = await analyzeEducationalFixture(fixture)

    expect(association.occurrences).toHaveLength(1)

    const results = association.occurrences.flatMap((occurrence) =>
      occurrence.occurrence.analysis.result.rules.flatMap((rule) =>
        evaluateContextualRuleApplicability(
          target,
          occurrence,
          rule,
          project.componentStyleBoundaries,
        ).map((applicability) => ({
          applicability,
          explanation: explainContextualApplicability(target, occurrence, applicability),
        })),
      ),
    )

    expect(results).toHaveLength(2)

    const [boundaryResult, tagResult] = results

    if (!boundaryResult || !tagResult) {
      throw new Error('Expected boundary and ordinary selector explanations')
    }

    expect(boundaryResult.applicability.scope.boundaries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: scenario.boundary,
          framework: scenario.framework,
        }),
      ]),
    )

    expect(tagResult.applicability.scope.boundaries).toEqual([])

    const boundaryConcepts = getContextualExplanationConcepts(boundaryResult.explanation)
    const tagConcepts = getContextualExplanationConcepts(tagResult.explanation)

    const references = getContextualExplanationEducationalReferences(boundaryResult.explanation)
    const expectedReferences = getContextualEducationalReferences(scenario.concept)

    expect(expectedReferences.length).toBeGreaterThan(0)
    expect(boundaryConcepts).toContain(scenario.concept)
    expect(references).toEqual(expect.arrayContaining([...expectedReferences]))

    const frameworkBoundaryConcepts = [
      'angular.host-selectors',
      'angular.deep-selectors',
      'vue.deep-selectors',
      'vue.global-selectors',
      'vue.slotted-selectors',
      'svelte.global-selectors',
    ] as const

    for (const concept of frameworkBoundaryConcepts) {
      expect(boundaryConcepts.includes(concept)).toBe(concept === scenario.concept)
      expect(tagConcepts).not.toContain(concept)
    }

    expect(boundaryConcepts).not.toContain('css.pseudo-classes')
    expect(boundaryConcepts).not.toContain('css.pseudo-elements')
  })
})

describe('Educational references for authored inline styling', () => {
  it.each([
    {
      name: 'HTML',
      attribute: 'style="color: green"',
      concept: 'html.style-attribute',
      mode: 'resolved',
    },
    {
      name: 'React',
      attribute: 'style={{ color: value }}',
      concept: 'react.inline-style',
      mode: 'unresolved',
    },
    {
      name: 'Angular',
      attribute: '[style.color]="color"',
      concept: 'angular.style-binding',
      mode: 'unresolved',
    },
    {
      name: 'Vue',
      attribute: ':style="{ color: \'green\' }"',
      concept: 'vue.style-binding',
      mode: 'resolved',
    },
    {
      name: 'Vue',
      attribute: ':style="{ color: value }"',
      concept: 'vue.style-binding',
      mode: 'unresolved',
    },
    {
      name: 'Vue',
      attribute: 'style="color: green"',
      concept: 'html.style-attribute',
      mode: 'resolved',
    },
    {
      name: 'Svelte',
      attribute: "style:color={'green'}",
      concept: 'svelte.style-binding',
      mode: 'resolved',
    },
    {
      name: 'Svelte',
      attribute: 'style:color={value}',
      concept: 'svelte.style-binding',
      mode: 'unresolved',
    },
    {
      name: 'Svelte',
      attribute: 'style="color: green"',
      concept: 'html.style-attribute',
      mode: 'resolved',
    },
  ] as const)('preserves $mode inline styling relevance in $name: $attribute', async (scenario) => {
    const base = specificityFixtures.find(({ name }) => name === scenario.name)

    if (!base) {
      throw new Error('Expected base educational fixture')
    }

    const originalAttribute = scenario.name === 'React' ? 'className="card"' : 'class="card"'

    expect(base.markup).toContain(originalAttribute)

    const fixture: EducationalFixture = {
      ...base,
      markup: base.markup.replace(originalAttribute, `${originalAttribute} ${scenario.attribute}`),
    }

    const { project, association, target } = await analyzeEducationalFixture(fixture)

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      project.componentStyleBoundaries,
      project,
    )

    const explanations = explainContextualPriority(target, ranking)
    const inlinePriority = explanations.filter(
      ({ reason }) => reason.family === 'priority' && reason.code === 'inline-precedence',
    )

    const summaries = explanations.filter(({ reason }) => reason.family === 'ranking')

    expect(summaries).toHaveLength(1)

    const summary = summaries[0]

    if (!summary) {
      throw new Error('Expected ranking explanation')
    }

    if (scenario.mode === 'resolved') {
      expect(ranking.leading?.kind).toBe('inline')
      expect(ranking.unresolvedInlineStyles).toEqual([])
      expect(inlinePriority).toHaveLength(2)
      expect(getContextualExplanationConcepts(summary)).not.toContain(scenario.concept)
    } else {
      expect(ranking.unresolvedInlineStyles).toHaveLength(1)
      expect(inlinePriority).toEqual([])
    }

    const relevantExplanations = scenario.mode === 'resolved' ? inlinePriority : [summary]

    const expectedReferences = getContextualEducationalReferences(scenario.concept)

    expect(expectedReferences.length).toBeGreaterThan(0)

    const inlineConcepts = [
      'html.style-attribute',
      'react.inline-style',
      'angular.style-binding',
      'vue.style-binding',
      'svelte.style-binding',
    ] as const

    for (const explanation of relevantExplanations) {
      const concepts = getContextualExplanationConcepts(explanation)
      const references = getContextualExplanationEducationalReferences(explanation)

      expect(concepts).toContain(scenario.concept)
      expect(references).toEqual(expect.arrayContaining([...expectedReferences]))

      for (const concept of inlineConcepts) {
        expect(concepts.includes(concept)).toBe(concept === scenario.concept)
      }

      if (scenario.mode === 'resolved') {
        expect(concepts).toEqual(['css.inline-style', scenario.concept])
      } else {
        expect(concepts).toContain('css.cascade')
      }
    }
  })
})

describe('Educational references for conditional analysis evidence', () => {
  it.each([
    {
      name: 'media query',
      css: '@media (min-width: 600px) { .card.card { color: blue } }',
      conditions: ['media'],
      concepts: ['css.media-queries'],
    },
    {
      name: 'feature query',
      css: '@supports (display: grid) { .card.card { color: blue } }',
      conditions: ['supports'],
      concepts: ['css.feature-queries'],
    },
    {
      name: 'container query',
      css: '@container (min-width: 300px) { .card.card { color: blue } }',
      conditions: ['container'],
      concepts: ['css.container-queries'],
    },
    {
      name: 'nested and repeated conditions',
      css: `
@media (min-width: 600px) {
  @media (orientation: landscape) {
    @supports (display: grid) {
      .card.card { color: blue }
    }
  }
}
`,
      conditions: ['media', 'media', 'supports'],
      concepts: ['css.media-queries', 'css.feature-queries'],
    },
    {
      name: 'conditional pseudo-class',
      css: '.card.card:hover { color: blue }',
      conditions: [],
      concepts: ['css.pseudo-classes'],
    },
  ] as const)('preserves relevant conditional references for $name', async (scenario) => {
    const base = specificityFixtures.find(({ name }) => name === 'HTML')

    if (!base) {
      throw new Error('Expected base HTML educational fixture')
    }

    const fixture: EducationalFixture = {
      ...base,
      externalStylesheet: `.card { color: red }\n${scenario.css}`,
    }

    const { project, association, target } = await analyzeEducationalFixture(fixture)

    const applicability = association.occurrences.flatMap((occurrence) =>
      occurrence.occurrence.analysis.result.rules.flatMap((rule) =>
        evaluateContextualRuleApplicability(
          target,
          occurrence,
          rule,
          project.componentStyleBoundaries,
        )
          .filter(({ outcome }) => outcome === 'conditional')
          .map((result) => ({
            result,
            explanation: explainContextualApplicability(target, occurrence, result),
          })),
      ),
    )

    expect(applicability).toHaveLength(1)

    const conditional = applicability[0]

    if (!conditional) {
      throw new Error('Expected conditional applicability evidence')
    }

    expect(conditional.result.conditions.map(({ kind }) => kind)).toEqual(scenario.conditions)

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      project.componentStyleBoundaries,
      project,
    )

    expect(ranking.status).toBe('conditional')

    const explanations = explainContextualPriority(target, ranking)
    const comparisons = explanations.filter(
      ({ reason }) => reason.family === 'conditional-priority',
    )

    expect(comparisons).toHaveLength(1)

    const comparison = comparisons[0]

    if (!comparison) {
      throw new Error('Expected conditional priority explanation')
    }

    expect(comparison.reason.code).toBe('specificity')
    expect(getContextualExplanationConcepts(comparison)).toContain('css.specificity')

    const conditionalTopics = [
      'css.media-queries',
      'css.feature-queries',
      'css.container-queries',
      'css.pseudo-classes',
    ] as const

    for (const explanation of [conditional.explanation, comparison]) {
      const concepts = getContextualExplanationConcepts(explanation)
      const references = getContextualExplanationEducationalReferences(explanation)

      expect(new Set(concepts).size).toBe(concepts.length)
      expect(new Set(references.map(({ id }) => id)).size).toBe(references.length)

      expect(conditionalTopics.filter((concept) => concepts.includes(concept)).sort()).toEqual(
        [...scenario.concepts].sort(),
      )

      for (const concept of scenario.concepts) {
        const expected = getContextualEducationalReferences(concept)

        expect(expected.length).toBeGreaterThan(0)
        expect(references).toEqual(expect.arrayContaining([...expected]))
      }

      const expectedReferenceIds = new Set(
        concepts.flatMap((concept) =>
          getContextualEducationalReferences(concept).map(({ id }) => id),
        ),
      )

      expect(new Set(references.map(({ id }) => id))).toEqual(expectedReferenceIds)

      expect(Object.isFrozen(concepts)).toBe(true)
      expect(Object.isFrozen(references)).toBe(true)
    }
  })
})

describe('Educational references for property relationships and limitations', () => {
  it.each([
    {
      declaration: 'color: red',
      property: 'color',
      expected: [
        {
          family: 'property-relationship',
          code: 'direct',
          concepts: [],
        },
      ],
    },
    {
      declaration: 'margin: 4px',
      property: 'margin-left',
      expected: [
        {
          family: 'property-relationship',
          code: 'shorthand',
          concepts: ['css.shorthand'],
        },
      ],
    },
    {
      declaration: 'margin-inline-start: 4px',
      property: 'margin-left',
      expected: [
        {
          family: 'property-relationship',
          code: 'overlapping',
          concepts: ['css.logical-properties'],
        },
        {
          family: 'limitation',
          code: 'property-overlap',
          concepts: ['css.logical-properties'],
        },
      ],
    },
    {
      declaration: 'all: unset',
      property: 'color',
      expected: [
        {
          family: 'property-relationship',
          code: 'overlapping',
          concepts: ['css.shorthand', 'css.wide-keywords'],
        },
        {
          family: 'limitation',
          code: 'property-overlap',
          concepts: ['css.shorthand', 'css.wide-keywords'],
        },
      ],
    },
    {
      declaration: 'color: revert',
      property: 'color',
      expected: [
        {
          family: 'limitation',
          code: 'cascade-rollback',
          concepts: ['css.wide-keywords'],
        },
      ],
    },
    {
      declaration: 'color: revert-layer',
      property: 'color',
      expected: [
        {
          family: 'limitation',
          code: 'cascade-rollback',
          concepts: ['css.wide-keywords', 'css.layers'],
        },
      ],
    },
  ] as const)(
    'preserves property-specific educational relevance for $declaration',
    async (scenario) => {
      const base = specificityFixtures.find(({ name }) => name === 'HTML')

      if (!base) {
        throw new Error('Expected base HTML educational fixture')
      }

      const fixture: EducationalFixture = {
        ...base,
        externalStylesheet: `.card { ${scenario.declaration} }`,
      }

      const { project, association, target } = await analyzeEducationalFixture(fixture)

      const ranking = rankContextualPropertyDeclarations(
        target,
        association,
        scenario.property,
        project.componentStyleBoundaries,
        project,
      )

      const explanations = explainContextualPriority(target, ranking)

      for (const expected of scenario.expected) {
        const matching = explanations.filter(
          ({ reason }) => reason.family === expected.family && reason.code === expected.code,
        )

        expect(matching).toHaveLength(1)

        const explanation = matching[0]

        if (!explanation) {
          throw new Error(`Expected ${expected.family}/${expected.code}`)
        }

        const concepts = getContextualExplanationConcepts(explanation)
        const references = getContextualExplanationEducationalReferences(explanation)

        expect(concepts).toEqual(expected.concepts)

        const catalogReferences = expected.concepts.flatMap((concept) =>
          getContextualEducationalReferences(concept),
        )

        const expectedReferenceIds = new Set(catalogReferences.map(({ id }) => id))

        expect(new Set(references.map(({ id }) => id))).toEqual(expectedReferenceIds)

        expect(references).toHaveLength(expectedReferenceIds.size)

        if (expected.concepts.length === 0) {
          expect(references).toEqual([])
        } else {
          expect(references.length).toBeGreaterThan(0)
        }

        if (scenario.declaration === 'color: revert') {
          expect(concepts).not.toContain('css.layers')
        }
      }
    },
  )
})
