import { describe, expect, it } from 'vitest'
import { analyzeAngularStyleBoundaries } from '../../packages/adapter-angular/src/index.js'
import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import type { SourceLocation } from '../../packages/contracts/src/index.js'
import {
  createClassIndex,
  findPotentialBoundaryRelationships,
} from '../../packages/core/src/index.js'
import { evaluateContextualRuleApplicability } from '../../packages/core/src/contextual-applicability.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const rootUri = 'file:///tests/fixtures/projects/angular-boundaries/'
const componentUri = `${rootUri}Components.ts`
const stylesheetUri = `${rootUri}shared.css`
const importedUri = `${rootUri}imported.css`

const selectors = [
  ':host',
  ':host(.active)',
  ':host-context(.theme) .card',
  ':host ::ng-deep .label',
  '.parent /deep/ .label',
  '.parent >>> .label',
]

const stylesheet = selectors.map((selector) => `${selector} { color: red; }`).join('\n')

const componentSource = String.raw`
import { Component, ViewEncapsulation } from '@angular/core'

@Component({
  template: '<div class="card label"></div>',
  styles: [':host(.active) .card { color: red; } .parent \u003e\u003e\u003e .label { color: red; }'],
  styleUrl: './shared.css',
})
class DefaultComponent {}

@Component({
  template: '<div class="card label"></div>',
  encapsulation: ViewEncapsulation.Emulated,
  styleUrl: './shared.css',
})
class EmulatedComponent {}

@Component({
  template: '<div class="card label"></div>',
  encapsulation: ViewEncapsulation.ShadowDom,
  styleUrl: './shared.css',
})
class ShadowComponent {}

@Component({
  template: '<div class="card label"></div>',
  encapsulation: ViewEncapsulation.None,
  styleUrl: './shared.css',
})
class GlobalComponent {}

@Component({
  template: '<div class="card label"></div>',
  encapsulation: dynamicMode,
  styleUrl: './shared.css',
})
class UnknownComponent {}
`

const documents = [
  {
    uri: componentUri,
    languageId: 'typescript',
    content: componentSource,
  },
  {
    uri: stylesheetUri,
    languageId: 'css',
    content: `@import './imported.css';\n${stylesheet}`,
  },
  {
    uri: importedUri,
    languageId: 'css',
    content: stylesheet,
  },
]

function readLocation(location: SourceLocation): string {
  const document = documents.find(({ uri }) => uri === location.uri)

  if (!document) {
    throw new Error(`Unexpected source document: ${location.uri}`)
  }

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

async function analyzeProject() {
  const { analyzer } = createFixtureProjectAnalyzer({
    name: 'angular-boundaries',
    documents,
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Angular style boundary integration', () => {
  it('interprets shared external styles according to component encapsulation', async () => {
    const result = await analyzeProject()
    const components = result.findings.components.declarations

    expect(result.externalStyles).toHaveLength(5)

    const expectedKinds = new Map([
      ['DefaultComponent', ['host', 'host', 'host-context', 'host', 'deep', 'deep', 'deep']],
      ['EmulatedComponent', ['host', 'host', 'host-context', 'host', 'deep', 'deep', 'deep']],
      ['ShadowComponent', ['host', 'host', 'host-context', 'host']],
      ['GlobalComponent', []],
      ['UnknownComponent', []],
    ])

    for (const external of result.externalStyles) {
      expect(external.targetUri).toBe(stylesheetUri)
      expect(external.result.status).toBe('partial')
      expect(
        external.result.diagnostics.map((diagnostic) => ({
          code: diagnostic.code,
          severity: diagnostic.severity,
          source: diagnostic.source,
        })),
      ).toEqual(
        ['.parent /deep/ .label', '.parent >>> .label'].map(() => ({
          code: 'css-unsupported-specificity',
          severity: 'warning',
          source: 'css',
        })),
      )
      expect(
        external.result.diagnostics.map(({ location }) => {
          if (!location) {
            throw new Error('Expected specificity diagnostic location')
          }

          return readLocation(location)
        }),
      ).toEqual(['.parent /deep/ .label', '.parent >>> .label'])

      const component = components.find(
        ({ location }) =>
          location.uri === external.reference.component?.uri &&
          location.range.start.offset === external.reference.component.range.start.offset,
      )

      if (!component?.name) {
        throw new Error('Expected stylesheet component ownership')
      }

      const findings = analyzeAngularStyleBoundaries(
        external.result.rules,
        external.reference.scopes,
      )

      expect(findings.boundaries.map(({ kind }) => kind)).toEqual(expectedKinds.get(component.name))

      expect(findings.scopeAttributes).toEqual([])

      for (const boundary of findings.boundaries) {
        expect(boundary.owner).toEqual(component.location)
        expect(boundary.framework).toBe('angular')
        expect(boundary.evidence.kind).toBe('inferred')
        expect(boundary.location.uri).toBe(stylesheetUri)
      }

      expect(
        external.result.rules.flatMap(({ selectors }) => selectors.map(({ text }) => text)),
      ).toEqual(selectors)
    }
  })

  it('preserves authored boundary and argument locations', async () => {
    const result = await analyzeProject()
    const external = result.externalStyles.find(({ reference }) =>
      reference.scopes.some(({ kind }) => kind === 'component'),
    )

    if (!external) {
      throw new Error('Expected an emulated stylesheet context')
    }

    const { boundaries } = analyzeAngularStyleBoundaries(
      external.result.rules,
      external.reference.scopes,
    )

    expect(boundaries.map(({ location }) => readLocation(location))).toEqual([
      ':host',
      ':host(.active)',
      ':host-context(.theme)',
      ':host',
      '::ng-deep',
      '/deep/',
      '>>>',
    ])

    expect(boundaries.map(({ selectorLocation }) => readLocation(selectorLocation))).toEqual([
      ':host',
      ':host(.active)',
      ':host-context(.theme) .card',
      ':host ::ng-deep .label',
      ':host ::ng-deep .label',
      '.parent /deep/ .label',
      '.parent >>> .label',
    ])

    expect(
      boundaries.map(({ argumentLocation }) =>
        argumentLocation ? readLocation(argumentLocation) : undefined,
      ),
    ).toEqual([undefined, '.active', '.theme', undefined, undefined, undefined, undefined])
  })

  it('preserves ordinary class definitions alongside boundary evidence', async () => {
    const result = await analyzeProject()

    for (const external of result.externalStyles) {
      expect(external.result.classDefinitions.map(({ name }) => name).sort()).toEqual([
        'active',
        'card',
        'label',
        'label',
        'label',
        'parent',
        'parent',
        'theme',
      ])

      for (const definition of external.result.classDefinitions) {
        expect(readLocation(definition.location)).toBe(`.${definition.name}`)
      }
    }
  })
})

describe('Angular contextual boundary projection', () => {
  it('maps embedded boundary syntax to authored TypeScript locations', async () => {
    const result = await analyzeProject()

    expect(result.embeddedStyles).toHaveLength(1)

    const embedded = result.embeddedStyles[0]

    if (!embedded) {
      throw new Error('Expected embedded stylesheet analysis')
    }

    expect(embedded.result.status).toBe('partial')
    expect(
      embedded.result.diagnostics.map((diagnostic) => ({
        code: diagnostic.code,
        severity: diagnostic.severity,
        source: diagnostic.source,
      })),
    ).toEqual(
      [String.raw`.parent \u003e\u003e\u003e .label`].map(() => ({
        code: 'css-unsupported-specificity',
        severity: 'warning',
        source: 'css',
      })),
    )
    expect(
      embedded.result.diagnostics.map(({ location }) => {
        if (!location) {
          throw new Error('Expected specificity diagnostic location')
        }

        return readLocation(location)
      }),
    ).toEqual([String.raw`.parent \u003e\u003e\u003e .label`])
    expect(embedded.result.documentUri).toBe(componentUri)
    expect(embedded.block.mappedContent).toBeDefined()

    const { boundaries } = analyzeAngularStyleBoundaries(
      embedded.result.rules,
      embedded.block.scopes,
    )

    expect(boundaries.map(({ kind }) => kind)).toEqual(['host', 'deep'])

    expect(boundaries.map(({ location }) => readLocation(location))).toEqual([
      ':host(.active)',
      String.raw`\u003e\u003e\u003e`,
    ])

    expect(boundaries.map(({ selectorLocation }) => readLocation(selectorLocation))).toEqual([
      ':host(.active) .card',
      String.raw`.parent \u003e\u003e\u003e .label`,
    ])

    expect(
      embedded.result.rules.flatMap(({ selectors }) => selectors.map(({ text }) => text)),
    ).toEqual([':host(.active) .card', '.parent >>> .label'])

    for (const boundary of boundaries) {
      expect(boundary.owner).toEqual(embedded.block.component)
      expect(boundary.location.uri).toBe(componentUri)
    }

    const argumentLocation = boundaries[0]?.argumentLocation

    if (!argumentLocation) {
      throw new Error('Expected host argument location')
    }

    expect(readLocation(argumentLocation)).toBe('.active')
    expect(boundaries[1]).not.toHaveProperty('argumentLocation')
  })

  it('preserves encapsulation interpretation across stylesheet imports', async () => {
    const result = await analyzeProject()

    expect(result.importedStyles).toHaveLength(5)

    for (const imported of result.importedStyles) {
      expect(imported.targetUri).toBe(importedUri)
      expect(imported.result.status).toBe('partial')
      expect(
        imported.result.diagnostics.map((diagnostic) => ({
          code: diagnostic.code,
          severity: diagnostic.severity,
          source: diagnostic.source,
        })),
      ).toEqual(
        ['.parent /deep/ .label', '.parent >>> .label'].map(() => ({
          code: 'css-unsupported-specificity',
          severity: 'warning',
          source: 'css',
        })),
      )
      expect(
        imported.result.diagnostics.map(({ location }) => {
          if (!location) {
            throw new Error('Expected specificity diagnostic location')
          }

          return readLocation(location)
        }),
      ).toEqual(['.parent /deep/ .label', '.parent >>> .label'])
      expect(imported.importChain).toHaveLength(1)

      if (imported.origin.kind !== 'external') {
        throw new Error('Expected an external stylesheet origin')
      }

      const reference = imported.origin.reference
      const external = result.externalStyles.find(
        (entry) =>
          entry.reference.component?.uri === reference.component?.uri &&
          entry.reference.component?.range.start.offset === reference.component?.range.start.offset,
      )

      if (!external) {
        throw new Error('Expected originating external stylesheet')
      }

      const original = analyzeAngularStyleBoundaries(
        external.result.rules,
        external.reference.scopes,
      )

      const projected = analyzeAngularStyleBoundaries(imported.result.rules, reference.scopes)

      expect(projected.boundaries.map(({ kind }) => kind)).toEqual(
        original.boundaries.map(({ kind }) => kind),
      )

      expect(projected.boundaries.map(({ location }) => readLocation(location))).toEqual(
        original.boundaries.map(({ location }) => readLocation(location)),
      )

      for (const boundary of projected.boundaries) {
        expect(boundary.owner).toEqual(reference.component)
        expect(boundary.location.uri).toBe(importedUri)
        expect(boundary.selectorLocation.uri).toBe(importedUri)
      }

      for (const rule of imported.result.rules) {
        expect(rule.scopes).toEqual(reference.scopes)
      }
    }
  })
})

describe('Angular boundary evidence safeguards', () => {
  it.each([':host', ':host ::ng-deep .card'])(
    'preserves unsupported enclosing boundary applicability for %s',
    async (selector) => {
      const { analyzer } = createFixtureProjectAnalyzer({
        name: 'angular-nested-boundaries',
        documents: [
          {
            uri: componentUri,
            languageId: 'typescript',
            content: `
import { Component } from '@angular/core'

@Component({
  template: '<div class="card"><span class="label">Status</span></div>',
  styles: ['${selector} { .label { color: red; } }'],
})
class ExampleComponent {}
`,
          },
        ],
      })

      const update = await analyzer.analyze()

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      const result = update.result
      const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
      const associations = collectContextualStylesheets(result, contexts)
      const association = associations.find(({ context }) => context.documentUri === componentUri)

      if (!association) {
        throw new Error('Expected Angular contextual stylesheet association')
      }

      const target = collectMarkupTargets(association.context).find(
        ({ element }) => element.tagName === 'span',
      )

      if (!target) {
        throw new Error('Expected nested selector target')
      }

      const occurrence = association.occurrences[0]
      const rule = result.embeddedStyles[0]?.result.rules.find(
        ({ nesting }) => nesting?.length === 1,
      )

      if (!occurrence || !rule) {
        throw new Error('Expected nested contextual stylesheet rule')
      }

      expect(rule.selectors[0]?.text).toBe('.label')
      expect(rule.selectors[0]?.pattern).toBeUndefined()
      expect(rule.nesting?.[0]?.selectors[0]?.text).toBe(selector)

      const applicability = evaluateContextualRuleApplicability(
        target,
        occurrence,
        rule,
        result.componentStyleBoundaries,
      )

      expect(applicability).toHaveLength(1)
      expect(['uncertain', 'unsupported']).toContain(applicability[0]?.outcome)
    },
  )

  it.each([':host', ':host ::ng-deep .card'])(
    'preserves inherited declaration boundary applicability for %s',
    async (selector) => {
      const { analyzer } = createFixtureProjectAnalyzer({
        name: 'angular-inherited-boundaries',
        documents: [
          {
            uri: componentUri,
            languageId: 'typescript',
            content: `
import { Component } from '@angular/core'

@Component({
  template: '<div class="card"><span class="label">Status</span></div>',
  styles: ['${selector} { .label { padding: 1rem; } color: red; }'],
})
class ExampleComponent {}
`,
          },
        ],
      })

      const update = await analyzer.analyze()

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      const result = update.result
      const contexts = collectMarkupContexts(result.effectiveDocuments, result.externalTemplates)
      const associations = collectContextualStylesheets(result, contexts)
      const association = associations.find(({ context }) => context.documentUri === componentUri)

      if (!association) {
        throw new Error('Expected Angular contextual stylesheet association')
      }

      const target = collectMarkupTargets(association.context).find(
        ({ element }) => element.tagName === 'div',
      )

      if (!target) {
        throw new Error('Expected inherited selector target')
      }

      const occurrence = association.occurrences[0]
      const rule = result.embeddedStyles[0]?.result.rules.find(
        ({ selectorOrigin }) => selectorOrigin === 'inherited',
      )

      if (!occurrence || !rule) {
        throw new Error('Expected inherited contextual stylesheet rule')
      }

      expect(rule.nesting).toHaveLength(1)
      expect(rule.selectors).toHaveLength(1)
      expect(rule.selectors[0]?.text).toBe(selector)
      expect(rule.selectors[0]?.pattern).toBeUndefined()
      expect(rule.selectors).toEqual(rule.nesting?.[0]?.selectors)
      expect(rule.declarations).toHaveLength(1)
      expect(rule.declarations[0]?.property).toBe('color')
      expect(rule.declarations[0]?.value).toBe('red')

      const applicability = evaluateContextualRuleApplicability(
        target,
        occurrence,
        rule,
        result.componentStyleBoundaries,
      )

      expect(applicability).toHaveLength(1)
      expect(['uncertain', 'unsupported']).toContain(applicability[0]?.outcome)
      expect(applicability[0]?.scope.boundaries.length).toBeGreaterThan(0)
    },
  )

  it('does not infer cross-component relationships from host or deep syntax', async () => {
    const result = await analyzeProject()
    const index = createClassIndex()

    for (const document of documents) {
      index.register({
        documentUri: document.uri,
        classDefinitions: result.contextualFindings.classes.definitions.filter(
          ({ location }) => location.uri === document.uri,
        ),
        classReferences: result.contextualFindings.classes.references.filter(
          ({ location }) => location.uri === document.uri,
        ),
      })
    }

    const boundaries = result.externalStyles.flatMap(
      (external) =>
        analyzeAngularStyleBoundaries(external.result.rules, external.reference.scopes).boundaries,
    )

    expect(boundaries.length).toBeGreaterThan(0)
    expect(findPotentialBoundaryRelationships(index, boundaries)).toEqual([])
  })

  it.each([
    ':host()',
    ':is(:host(.active), .card)',
    ':is(.parent >>> .child)',
    ':is(.parent /deep/ .child)',
    '.parent > > > .child',
    '.parent >>>> .child',
    '[data-value=">>> /deep/ ::ng-deep"]',
    ':custom(.parent >>> .child)',
  ])('does not infer boundaries from %s', async (selector) => {
    const analysis = await cssAdapter.analyze({
      uri: stylesheetUri,
      languageId: 'css',
      content: `${selector} { color: red; }`,
    })

    expect(analysis.status).not.toBe('failed')
    expect(analysis.rules).toHaveLength(1)

    expect(
      analyzeAngularStyleBoundaries(analysis.rules, [
        {
          kind: 'component',
          owner: {
            uri: componentUri,
            range: {
              start: { line: 0, column: 0, offset: 0 },
              end: { line: 0, column: 1, offset: 1 },
            },
          },
        },
      ]).boundaries,
    ).toEqual([])
  })
})
