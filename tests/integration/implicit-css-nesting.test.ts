import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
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
