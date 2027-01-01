import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer, type FixtureProject } from './helpers/fixture-project.js'

const name = 'implicit-css-nesting'
const rootUri = `file:///tests/fixtures/projects/${name}/`

const css = '.card { color: red; .label { color: blue; } padding: 1rem; }'
const markup = '<article class="card"><span class="label"></span></article>'

function document(
  path: string,
  languageId: SourceDocument['languageId'],
  content: string,
): SourceDocument {
  return { uri: `${rootUri}${path}`, languageId, content }
}

interface NestingScenario {
  readonly name: string
  readonly documents: readonly SourceDocument[]
  readonly path: 'standalone' | 'embedded' | 'external' | 'imported'
  readonly scopeKinds: readonly string[]
}

const scenarios: readonly NestingScenario[] = [
  {
    name: 'CSS standalone',
    documents: [document('card.css', 'css', css)],
    path: 'standalone',
    scopeKinds: ['global'],
  },
  {
    name: 'HTML embedded',
    documents: [
      document(
        'index.html',
        'html',
        `<!doctype html><html lang="en"><head><title>Card</title><style>${css}</style></head><body>${markup}</body></html>`,
      ),
    ],
    path: 'embedded',
    scopeKinds: ['global'],
  },
  {
    name: 'HTML with separate stylesheet',
    documents: [
      document(
        'index.html',
        'html',
        `<!doctype html><html lang="en"><head><title>Card</title><link rel="stylesheet" href="./card.css"></head><body>${markup}</body></html>`,
      ),
      document('card.css', 'css', css),
    ],
    path: 'standalone',
    scopeKinds: ['global'],
  },
  {
    name: 'React imported CSS',
    documents: [
      document(
        'Card.tsx',
        'typescriptreact',
        `import './card.css'
         export function Card() {
           return <article className="card"><span className="label" /></article>
         }`,
      ),
      document('card.css', 'css', css),
    ],
    path: 'external',
    scopeKinds: ['global'],
  },
  {
    name: 'React CSS Module',
    documents: [
      document(
        'Card.tsx',
        'typescriptreact',
        `import styles from './Card.module.css'
         export function Card() {
           return <article className={styles.card}><span className={styles.label} /></article>
         }`,
      ),
      document('Card.module.css', 'css', css),
    ],
    path: 'external',
    scopeKinds: ['unknown'],
  },
  {
    name: 'Vue scoped CSS',
    documents: [
      document('Card.vue', 'vue', `<template>${markup}</template><style scoped>${css}</style>`),
    ],
    path: 'embedded',
    scopeKinds: ['component'],
  },
  {
    name: 'Vue global CSS',
    documents: [document('Card.vue', 'vue', `<template>${markup}</template><style>${css}</style>`)],
    path: 'embedded',
    scopeKinds: ['global'],
  },
  {
    name: 'Vue external scoped CSS',
    documents: [
      document(
        'Card.vue',
        'vue',
        `<template>${markup}</template><style scoped src="./card.css"></style>`,
      ),
      document('card.css', 'css', css),
    ],
    path: 'external',
    scopeKinds: ['component'],
  },
  {
    name: 'Angular inline CSS',
    documents: [
      document(
        'Card.ts',
        'typescript',
        `import { Component } from '@angular/core'
         @Component({
           template: '${markup}',
           styles: ['${css}'],
         })
         class CardComponent {}`,
      ),
    ],
    path: 'embedded',
    scopeKinds: ['component'],
  },
  {
    name: 'Angular external CSS',
    documents: [
      document(
        'Card.ts',
        'typescript',
        `import { Component } from '@angular/core'
         @Component({
           template: '${markup}',
           styleUrl: './card.css',
         })
         class CardComponent {}`,
      ),
      document('card.css', 'css', css),
    ],
    path: 'external',
    scopeKinds: ['component'],
  },
  {
    name: 'Svelte component CSS',
    documents: [document('Card.svelte', 'svelte', `${markup}<style>${css}</style>`)],
    path: 'embedded',
    scopeKinds: ['component'],
  },
  {
    name: 'Svelte imported CSS',
    documents: [
      document('Card.svelte', 'svelte', `${markup}<style>@import './card.css';</style>`),
      document('card.css', 'css', css),
    ],
    path: 'imported',
    scopeKinds: ['component'],
  },
]

describe.each(scenarios)('$name implicit nesting', (scenario) => {
  it('preserves contextual nested declaration ranking evidence', async () => {
    const project: FixtureProject = {
      name,
      documents: scenario.documents,
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result
    const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
    const associations = collectContextualStylesheets(result, contexts)

    if (scenario.name === 'CSS standalone') {
      expect(associations).toEqual([])
      return
    }

    const association = associations.find(
      ({ context }) => context.documentUri === scenario.documents[0]?.uri,
    )

    if (!association) {
      throw new Error('Expected contextual stylesheet association')
    }

    const targets = collectMarkupTargets(association.context)
    const target = targets.find(({ element }) => element.tagName === 'span')

    if (!target) {
      throw new Error('Expected nested selector target')
    }

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      result.componentStyleBoundaries,
      result,
    )

    const candidates = [
      ...(ranking.leading ? [ranking.leading] : []),
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.conditional,
      ...ranking.uncertain,
      ...ranking.unsupported,
      ...ranking.excluded,
    ]

    const nested = candidates.find(
      (candidate) =>
        candidate.kind === 'stylesheet' &&
        candidate.selector.text === '.label' &&
        candidate.rule.nesting?.length === 1,
    )

    if (!nested || nested.kind !== 'stylesheet') {
      throw new Error('Expected contextual nested declaration candidate')
    }

    expect(nested.selector.specificity).toEqual([0, 2, 0])
    expect(nested.declaration.value.trim()).toBe('blue')
    expect(readFixtureLocation(project, nested.selector.location)).toBe('.label')
    if (!nested.declaration.valueLocation) {
      throw new Error('Expected authored nested declaration value location')
    }

    expect(readFixtureLocation(project, nested.declaration.valueLocation)).toBe('blue')

    if (scenario.documents[0]?.languageId === 'html') {
      expect(ranking.orderEstablished).toBe(true)
      expect(ranking.status).toBe('established')
      expect(ranking.leading).toEqual(nested)
      expect(ranking.uncertain).toEqual([])
      expect(ranking.unsupported).toEqual([])
    } else {
      expect(ranking.orderEstablished).toBe(false)
      expect(['uncertain', 'unsupported']).toContain(ranking.status)
    }
  })

  it('preserves contextual inherited declaration ranking evidence', async () => {
    const project: FixtureProject = {
      name,
      documents: scenario.documents,
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result
    const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
    const associations = collectContextualStylesheets(result, contexts)

    if (scenario.name === 'CSS standalone') {
      expect(associations).toEqual([])
      return
    }

    const association = associations.find(
      ({ context }) => context.documentUri === scenario.documents[0]?.uri,
    )

    if (!association) {
      throw new Error('Expected contextual stylesheet association')
    }

    const targets = collectMarkupTargets(association.context)
    const target = targets.find(({ element }) => element.tagName === 'article')

    if (!target) {
      throw new Error('Expected inherited selector target')
    }

    const ranking = rankContextualPropertyDeclarations(
      target,
      association,
      'padding',
      result.componentStyleBoundaries,
      result,
    )

    const candidates = [
      ...(ranking.leading ? [ranking.leading] : []),
      ...ranking.lowerPriority.map(({ candidate }) => candidate),
      ...ranking.conditional,
      ...ranking.uncertain,
      ...ranking.unsupported,
      ...ranking.excluded,
    ]

    const inherited = candidates.find(
      (candidate) =>
        candidate.kind === 'stylesheet' &&
        candidate.rule.selectorOrigin === 'inherited' &&
        candidate.selector.text === '.card',
    )

    if (!inherited || inherited.kind !== 'stylesheet') {
      throw new Error('Expected contextual inherited declaration candidate')
    }

    expect(inherited.rule.nesting).toHaveLength(1)
    expect(inherited.rule.selectors).toEqual(inherited.rule.nesting?.[0]?.selectors)
    expect(inherited.selector.specificity).toEqual([0, 1, 0])
    expect(inherited.selector.provenance.kind).toBe('authored')
    expect(inherited.declaration.property).toBe('padding')
    expect(inherited.declaration.value.trim()).toBe('1rem')
    expect(inherited.declaration.provenance.kind).toBe('authored')
    expect(inherited.ruleIndex).toBe(2)
    expect(inherited.declarationIndex).toBe(0)
    expect(inherited.rule.scopes.map(({ kind }) => kind)).toEqual(scenario.scopeKinds)
    expect(readFixtureLocation(project, inherited.selector.location)).toBe('.card')

    if (!inherited.declaration.valueLocation) {
      throw new Error('Expected authored inherited declaration value location')
    }

    expect(readFixtureLocation(project, inherited.declaration.valueLocation)).toBe('1rem')

    if (scenario.documents[0]?.languageId === 'html') {
      expect(ranking.orderEstablished).toBe(true)
      expect(ranking.status).toBe('established')
      expect(ranking.leading).toEqual(inherited)
      expect(ranking.lowerPriority).toEqual([])
      expect(ranking.uncertain).toEqual([])
      expect(ranking.unsupported).toEqual([])
    } else {
      expect(ranking.orderEstablished).toBe(false)
      expect(['uncertain', 'unsupported']).toContain(ranking.status)
    }
  })

  it('preserves nested findings and contextual source information', async () => {
    const project: FixtureProject = {
      name,
      documents: scenario.documents,
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result

    expect(result.diagnostics).toEqual([])
    expect(result.status).toBe('complete')

    const analysis =
      scenario.path === 'embedded'
        ? result.embeddedStyles[0]?.result
        : scenario.path === 'external'
          ? result.externalStyles[0]?.result
          : scenario.path === 'imported'
            ? result.importedStyles[0]?.result
            : result.documents.find(({ kind }) => kind === 'styling')?.result

    if (!analysis || !('rules' in analysis)) {
      throw new Error('Expected stylesheet analysis')
    }

    expect(analysis.status).toBe('complete')
    expect(analysis.diagnostics).toEqual([])

    expect(
      analysis.rules.map((rule) => ({
        selectors: rule.selectors.map(({ text }) => text),
        specificity: rule.selectors.map(({ specificity }) => specificity),
        origin: rule.selectorOrigin,
        nestingDepth: rule.nesting?.length ?? 0,
        declarations: rule.declarations.map(({ property }) => property),
      })),
    ).toEqual([
      {
        selectors: ['.card'],
        specificity: [[0, 1, 0]],
        origin: 'authored',
        nestingDepth: 0,
        declarations: ['color'],
      },
      {
        selectors: ['.label'],
        specificity: [[0, 2, 0]],
        origin: 'authored',
        nestingDepth: 1,
        declarations: ['color'],
      },
      {
        selectors: ['.card'],
        specificity: [[0, 1, 0]],
        origin: 'inherited',
        nestingDepth: 1,
        declarations: ['padding'],
      },
    ])

    const nested = analysis.rules[1]?.selectors[0]
    const enclosing = analysis.rules[1]?.nesting?.[0]?.selectors[0]
    const pattern = nested?.pattern
    const parent = pattern?.[0]?.tests[0]
    const subject = pattern?.[1]?.tests[0]

    if (
      !nested ||
      !enclosing ||
      !pattern ||
      parent?.kind !== 'functional' ||
      subject?.kind !== 'class'
    ) {
      throw new Error('Expected preserved nested selector evidence')
    }

    expect(nested.text).toBe('.label')
    expect(nested.specificity).toEqual([0, 2, 0])
    expect(enclosing.text).toBe('.card')
    expect(enclosing.specificity).toEqual([0, 1, 0])
    expect(pattern).toHaveLength(2)

    expect(parent.name).toBe('is')
    expect(parent.selectors).toHaveLength(1)
    expect(parent.selectors[0]).toEqual(enclosing.pattern)

    expect(pattern[0]?.combinator).toBeNull()
    expect(pattern[0]?.location).toBeUndefined()
    expect(parent.location).toBeUndefined()
    expect(pattern[1]?.combinator).toBe('descendant')
    expect(pattern[1]?.combinatorLocation).toBeUndefined()

    const parentClass = parent.selectors[0]?.[0]?.tests[0]

    if (parentClass?.kind !== 'class' || !parentClass.location || !subject.location) {
      throw new Error('Expected authored nested selector locations')
    }

    expect(parentClass.name).toBe('card')
    expect(subject.name).toBe('label')
    expect(readFixtureLocation(project, parentClass.location)).toBe('.card')
    expect(readFixtureLocation(project, subject.location)).toBe('.label')
    expect(readFixtureLocation(project, enclosing.location)).toBe('.card')
    expect(readFixtureLocation(project, nested.location)).toBe('.label')

    expect(Object.isFrozen(pattern)).toBe(true)
    expect(Object.isFrozen(parent)).toBe(true)
    expect(Object.isFrozen(parent.selectors)).toBe(true)
    expect(Object.isFrozen(parent.selectors[0])).toBe(true)
    expect(Object.isFrozen(parentClass)).toBe(true)

    expect(analysis.classDefinitions.map(({ name }) => name)).toEqual(['card', 'label'])

    for (const rule of analysis.rules) {
      expect(rule.scopes.map(({ kind }) => kind)).toEqual(scenario.scopeKinds)

      for (const selector of rule.selectors) {
        expect(readFixtureLocation(project, selector.location)).toBe(selector.text)
      }

      for (const scope of rule.scopes) {
        if (scope.kind === 'component') {
          expect(
            result.findings.components.declarations.some(
              ({ location }) =>
                location.uri === scope.owner.uri &&
                location.range.start.offset === scope.owner.range.start.offset &&
                location.range.end.offset === scope.owner.range.end.offset,
            ),
          ).toBe(true)
        }
      }
    }

    if (scenario.name !== 'CSS standalone' && scenario.name !== 'React CSS Module') {
      const relationships = result.contextualFindings.classes.relationships.filter(
        ({ definition }) => definition.name === 'label',
      )

      const expectedScopes =
        scenario.scopeKinds.includes('component') &&
        (scenario.path === 'external' || scenario.path === 'imported')
          ? [['global'], ['component']]
          : [scenario.scopeKinds]

      const relationshipScopes = relationships.map(({ definition }) =>
        definition.scopes.map(({ kind }) => kind),
      )

      expect(relationshipScopes).toEqual(expect.arrayContaining(expectedScopes))

      for (const { definition, reference } of relationships) {
        expect(readFixtureLocation(project, definition.location)).toBe('.label')
        expect(readFixtureLocation(project, reference.location)).toBe('label')
        expect(expectedScopes).toContainEqual(definition.scopes.map(({ kind }) => kind))

        for (const scope of definition.scopes) {
          if (scope.kind === 'component') {
            expect(reference.component).toEqual(scope.owner)
          }
        }
      }
    }

    for (const definition of analysis.classDefinitions) {
      expect(definition.scopes.map(({ kind }) => kind)).toEqual(scenario.scopeKinds)
      expect(readFixtureLocation(project, definition.location)).toBe(`.${definition.name}`)
      expect(definition.provenance.kind).toBe('authored')
    }
  })
})
