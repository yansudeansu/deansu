import { describe, expect, it } from 'vitest'
import { traceContextualColorInheritance } from '../../packages/core/src/contextual-color-inheritance.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { evaluateMarkupParent } from '../../packages/core/src/markup-relationships.js'
import { angularAdapter } from '../../packages/adapter-angular/src/index.js'
import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import { reactAdapter } from '../../packages/adapter-react/src/index.js'
import { vueAdapter } from '../../packages/adapter-vue/src/index.js'
import { createAdapterRegistry, findComponentConsumption } from '../../packages/core/src/index.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { angularFixture, createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

describe('Angular adapter registration', () => {
  it('selects the Angular adapter for TypeScript documents', () => {
    const registry = createAdapterRegistry([angularAdapter])

    expect(registry.get('angular')).toBe(angularAdapter)
    expect(registry.select('typescript', 'framework')).toBe(angularAdapter)
    expect(registry.select('javascript', 'framework')).toBeUndefined()
    expect(registry.select('typescriptreact', 'framework')).toBeUndefined()
    expect(registry.select('html', 'framework')).toBeUndefined()
    expect(registry.select('typescript', 'styling')).toBeUndefined()
  })

  it('coexists with the existing framework and styling adapters', () => {
    const registry = createAdapterRegistry([
      angularAdapter,
      cssAdapter,
      htmlAdapter,
      reactAdapter,
      vueAdapter,
    ])

    expect(registry.select('typescript', 'framework')).toBe(angularAdapter)
    expect(registry.select('typescriptreact', 'framework')).toBe(reactAdapter)
    expect(registry.select('javascriptreact', 'framework')).toBe(reactAdapter)
    expect(registry.select('vue', 'framework')).toBe(vueAdapter)
    expect(registry.select('html', 'framework')).toBe(htmlAdapter)
    expect(registry.select('css', 'styling')).toBe(cssAdapter)
  })
})

describe('Angular project orchestration', () => {
  it('analyzes Angular components and CSS through the shared project analyzer', async () => {
    const rootUri = 'file:///tests/fixtures/projects/angular-minimal/'
    const componentUri = `${rootUri}Card.ts`
    const stylesheetUri = `${rootUri}card.css`

    const { analyzer } = createFixtureProjectAnalyzer({
      name: 'angular-minimal',
      documents: [
        {
          uri: componentUri,
          languageId: 'typescript',
          content: `
            import { Component } from '@angular/core'

            @Component({
              template: '<article class="card" [class.active]="available"></article>',
              styleUrl: './card.css',
            })
            class CardComponent {}

            throw new Error('Fixture source must not be executed')
          `,
        },
        {
          uri: stylesheetUri,
          languageId: 'css',
          content: '.card { color: red; } .active { color: green; }',
        },
      ],
    })

    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents).toHaveLength(2)

    expect(result.documents.map(({ adapterId }) => adapterId)).toEqual(['angular', 'css'])

    expect(result.documents.every(({ result }) => result.status === 'complete')).toBe(true)

    const declarations = result.findings.components.declarations
    const component = declarations[0]

    expect(declarations).toHaveLength(1)

    if (!component) {
      throw new Error('Expected the Angular component declaration')
    }

    expect(component.name).toBe('CardComponent')
    expect(component.location.uri).toBe(componentUri)

    expect(result.findings.classes.references).toMatchObject([
      {
        kind: 'static',
        name: 'card',
        component: component.location,
        location: { uri: componentUri },
      },
      {
        kind: 'possible',
        name: 'active',
        component: component.location,
        location: { uri: componentUri },
      },
    ])

    expect(result.findings.classes.definitions.map(({ name }) => name).sort()).toEqual([
      'active',
      'card',
    ])

    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: componentUri,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: './card.css',
            languageId: 'css',
            component: component.location,
            scopes: [{ kind: 'component', owner: component.location }],
          },
        },
        target: {
          kind: 'resolved',
          uri: stylesheetUri,
        },
      },
    ])

    expect(result.externalStyles).toMatchObject([
      {
        targetUri: stylesheetUri,
        adapterId: 'css',
        reference: {
          component: component.location,
          scopes: [{ kind: 'component', owner: component.location }],
        },
        result: { status: 'complete' },
      },
    ])

    expect(result.embeddedStyles).toEqual([])
    expect(result.externalTemplates).toEqual([])
    expect(result.importedStyles).toEqual([])

    expect(result.contextualFindings.components).toEqual(result.findings.components)
    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)
  })
})

describe('Angular authored component reference integration', () => {
  const rootUri = 'file:///tests/fixtures/projects/angular-references/'

  const component = {
    uri: `${rootUri}Components.ts`,
    languageId: 'typescript' as const,
    content: `
      import { Component } from '@angular/core'

      @Component({ template: '<app-inline />' })
      class InlineComponent {}

      @Component({ templateUrl: './shared.html' })
      class FirstComponent {}

      @Component({ templateUrl: './shared.html' })
      class SecondComponent {}
    `,
  }

  const template = {
    uri: `${rootUri}shared.html`,
    languageId: 'html' as const,
    content: '<app-child />',
  }

  function createProject() {
    return createFixtureProjectAnalyzer({
      name: 'angular-references',
      documents: [component, template],
    })
  }

  async function analyzeProject(analyzer: ReturnType<typeof createProject>['analyzer']) {
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    return update.result
  }

  it('aggregates inline and contextual external component references', async () => {
    const { analyzer } = createProject()
    const result = await analyzeProject(analyzer)
    const { declarations, references } = result.findings.components

    expect(result.status).toBe('complete')
    expect(declarations).toHaveLength(3)
    expect(references).toHaveLength(3)
    expect(result.externalTemplates).toHaveLength(2)

    expect(references.map(({ name }) => name).sort()).toEqual([
      'app-child',
      'app-child',
      'app-inline',
    ])

    expect(result.contextualFindings.components).toEqual(result.findings.components)

    for (const declaration of declarations) {
      const consumption = findComponentConsumption(result.findings, declaration.location)

      expect(consumption.componentReferences).toHaveLength(1)

      const reference = consumption.componentReferences[0]

      if (!reference) {
        throw new Error('Expected an owned component reference')
      }

      const isInline = declaration.name === 'InlineComponent'
      const document = isInline ? component : template
      const expectedName = isInline ? 'app-inline' : 'app-child'

      expect(reference.name).toBe(expectedName)
      expect(reference.component).toEqual(declaration.location)
      expect(reference.location.uri).toBe(document.uri)
      expect(reference.nameLocation.uri).toBe(document.uri)

      expect(reference.evidence).toMatchObject({
        kind: 'source',
        locations: [reference.nameLocation],
      })

      expect(
        document.content.slice(
          reference.nameLocation.range.start.offset,
          reference.nameLocation.range.end.offset,
        ),
      ).toBe(expectedName)

      expect(
        document.content.slice(
          reference.location.range.start.offset,
          reference.location.range.end.offset,
        ),
      ).toBe(`<${expectedName} />`)
    }
  })

  it('preserves distinct owners for the same authored external reference', async () => {
    const { analyzer } = createProject()
    const result = await analyzeProject(analyzer)

    const references = result.findings.components.references.filter(
      ({ location }) => location.uri === template.uri,
    )

    expect(references).toHaveLength(2)

    const [first, second] = references

    if (!first || !second) {
      throw new Error('Expected both contextual references')
    }

    expect(first.component).toBeDefined()
    expect(second.component).toBeDefined()
    expect(first.component).not.toEqual(second.component)
    expect(first.location).toEqual(second.location)
    expect(first.nameLocation).toEqual(second.nameLocation)

    const contextualReferences = result.externalTemplates.flatMap(
      ({ result }) => result.componentReferences ?? [],
    )

    expect(references).toEqual(contextualReferences)
  })

  it('refreshes both contextual references after an external template change', async () => {
    const { analyzer, provider } = createProject()
    const initial = await analyzeProject(analyzer)

    provider.register({
      ...template,
      content: '<app-replacement />',
    })

    const updated = await analyzeProject(analyzer)

    expect(updated.findings.components.references.map(({ name }) => name).sort()).toEqual([
      'app-inline',
      'app-replacement',
      'app-replacement',
    ])

    for (const declaration of updated.findings.components.declarations) {
      const consumption = findComponentConsumption(updated.findings, declaration.location)

      expect(consumption.componentReferences.map(({ name }) => name)).toEqual([
        declaration.name === 'InlineComponent' ? 'app-inline' : 'app-replacement',
      ])
    }

    expect(initial.findings.components.references.map(({ name }) => name).sort()).toEqual([
      'app-child',
      'app-child',
      'app-inline',
    ])
  })

  it('removes external component references when their template is removed', async () => {
    const { analyzer, provider } = createProject()
    const initial = await analyzeProject(analyzer)

    expect(initial.findings.components.references).toHaveLength(3)
    expect(provider.remove(template.uri)).toBe(true)

    const updated = await analyzeProject(analyzer)

    expect(updated.findings.components.declarations).toHaveLength(3)
    expect(updated.externalTemplates).toEqual([])

    expect(updated.findings.components.references.map(({ name }) => name)).toEqual(['app-inline'])

    expect(initial.findings.components.references).toHaveLength(3)
  })
})

describe('Angular representative project', () => {
  async function analyzeProject() {
    const { analyzer } = createFixtureProjectAnalyzer(angularFixture)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed Angular project analysis')
    }

    return update.result
  }

  it('preserves all seven fixture source documents', () => {
    expect(angularFixture.documents).toHaveLength(7)

    expect(
      angularFixture.documents.map(({ uri, languageId }) => ({
        path: uri.replace('file:///tests/fixtures/projects/angular/', ''),
        languageId,
      })),
    ).toEqual([
      { path: 'App.ts', languageId: 'typescript' },
      { path: 'components/StatusCard.ts', languageId: 'typescript' },
      { path: 'templates/card.html', languageId: 'html' },
      { path: 'styles/card.css', languageId: 'css' },
      { path: 'styles/shared.css', languageId: 'css' },
      { path: 'styles/tokens.css', languageId: 'css' },
      { path: 'styles/tokens.scss', languageId: 'scss' },
    ])
  })

  it('analyzes supported documents and preserves the unsupported stylesheet', async () => {
    const result = await analyzeProject()

    expect(result.status).toBe('partial')
    expect(result.documents).toHaveLength(6)
    expect(result.unsupportedDocuments).toHaveLength(1)

    expect(result.documents.map(({ adapterId }) => adapterId).sort()).toEqual([
      'angular',
      'angular',
      'css',
      'css',
      'css',
      'html',
    ])

    const templateUri = 'file:///tests/fixtures/projects/angular/templates/card.html'

    const template = result.documents.find(({ result }) => result.documentUri === templateUri)

    expect(template).toMatchObject({
      adapterId: 'html',
      result: {
        status: 'partial',
        diagnostics: [
          {
            code: 'html-missing-doctype',
            severity: 'error',
            message: 'missing doctype',
            source: 'html',
            location: {
              uri: templateUri,
              range: {
                start: { offset: 0, line: 0, column: 0 },
                end: { offset: 0, line: 0, column: 0 },
              },
            },
          },
        ],
      },
    })

    expect(template?.result.diagnostics).toHaveLength(1)

    const otherDocuments = result.documents.filter(
      ({ result }) => result.documentUri !== templateUri,
    )

    expect(otherDocuments).toHaveLength(5)

    for (const { result } of otherDocuments) {
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
    }

    expect(result.unsupportedDocuments).toMatchObject([
      {
        uri: 'file:///tests/fixtures/projects/angular/styles/tokens.scss',
        languageId: 'scss',
      },
    ])
  })

  it('analyzes both external template references through Angular', async () => {
    const result = await analyzeProject()

    expect(result.externalTemplates).toHaveLength(2)

    expect(result.externalTemplates).toMatchObject([
      {
        adapterId: 'angular',
        targetUri: 'file:///tests/fixtures/projects/angular/templates/card.html',
        result: { status: 'complete', diagnostics: [] },
      },
      {
        adapterId: 'angular',
        targetUri: 'file:///tests/fixtures/projects/angular/templates/card.html',
        result: { status: 'complete', diagnostics: [] },
      },
    ])
  })
  it('preserves all component declarations and their authored name locations', async () => {
    const result = await analyzeProject()
    const declarations = result.findings.components.declarations
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    expect(declarations).toHaveLength(3)

    expect(
      declarations.map(({ name, location }) => ({
        name,
        uri: location.uri,
      })),
    ).toEqual([
      { name: 'App', uri: `${rootUri}App.ts` },
      { name: 'StatusCard', uri: `${rootUri}components/StatusCard.ts` },
      { name: 'StatusSummary', uri: `${rootUri}components/StatusCard.ts` },
    ])

    for (const declaration of declarations) {
      expect(declaration.nameLocation).toBeDefined()

      if (!declaration.nameLocation) {
        throw new Error('Expected an authored component name location')
      }

      expect(readFixtureLocation(angularFixture, declaration.nameLocation)).toBe(declaration.name)

      expect(declaration.nameLocation.uri).toBe(declaration.location.uri)
      expect(declaration.nameLocation.range.start.offset).toBeGreaterThanOrEqual(
        declaration.location.range.start.offset,
      )
      expect(declaration.nameLocation.range.end.offset).toBeLessThanOrEqual(
        declaration.location.range.end.offset,
      )
    }
  })

  it('preserves independent component identities within the same document', async () => {
    const result = await analyzeProject()
    const declarations = result.findings.components.declarations

    const card = declarations.find(({ name }) => name === 'StatusCard')
    const summary = declarations.find(({ name }) => name === 'StatusSummary')

    if (!card || !summary) {
      throw new Error('Expected both component declarations')
    }

    expect(card.location.uri).toBe(summary.location.uri)
    expect(card.location).not.toEqual(summary.location)

    expect(card.location.range.end.offset).toBeLessThanOrEqual(summary.location.range.start.offset)

    expect(readFixtureLocation(angularFixture, card.location)).toContain('class StatusCard')
    expect(readFixtureLocation(angularFixture, summary.location)).toContain('class StatusSummary')
  })

  it('preserves independent component ownership of the shared external template', async () => {
    const result = await analyzeProject()
    const declarations = result.findings.components.declarations

    const card = declarations.find(({ name }) => name === 'StatusCard')
    const summary = declarations.find(({ name }) => name === 'StatusSummary')

    if (!card || !summary) {
      throw new Error('Expected both component declarations')
    }

    expect(result.externalTemplates).toHaveLength(2)

    expect(result.externalTemplates).toMatchObject([
      {
        reference: {
          specifier: '../templates/card.html',
          component: card.location,
        },
      },
      {
        reference: {
          specifier: '../templates/card.html',
          component: summary.location,
        },
      },
    ])

    for (const template of result.externalTemplates) {
      expect(readFixtureLocation(angularFixture, template.reference.specifierLocation)).toBe(
        '../templates/card.html',
      )

      expect(template.result.classReferences).toHaveLength(7)

      for (const reference of template.result.classReferences) {
        expect(reference.component).toEqual(template.reference.component)
        expect(reference.location.uri).toBe(template.targetUri)
      }
    }
  })
  it('preserves inline template markup and original TypeScript locations', async () => {
    const result = await analyzeProject()
    const appUri = 'file:///tests/fixtures/projects/angular/App.ts'

    const document = result.documents.find(({ result }) => result.documentUri === appUri)

    const component = result.findings.components.declarations.find(({ name }) => name === 'App')

    if (!document || document.kind !== 'framework' || !component) {
      throw new Error('Expected the Angular App document and component')
    }

    expect(document.result.elements).toHaveLength(1)

    const main = document.result.elements?.[0]

    if (!main || main.origin !== 'authored') {
      throw new Error('Expected the authored main element')
    }

    expect(main).toMatchObject({
      tagName: 'main',
      structure: 'template',
      component: component.location,
      location: { uri: appUri },
    })

    expect(main.children.map(({ tagName }) => tagName)).toEqual(['h1', 'section'])

    const classAttribute = main.attributes.find(({ name }) => name === 'class')

    expect(classAttribute?.value).toBe('dashboard surface')

    if (!classAttribute?.valueLocation) {
      throw new Error('Expected an authored class attribute value location')
    }

    expect(readFixtureLocation(angularFixture, classAttribute.valueLocation)).toBe(
      String.raw`dashboard surf\u0061ce`,
    )

    expect(readFixtureLocation(angularFixture, main.location)).toBe(
      String.raw`<main class="dashboard surf\u0061ce">
      <h1 class="title">Service status</h1>
      <section [class.ready]="available" [class]="classes">Service overview</section>
    </main>`,
    )

    for (const child of main.children) {
      expect(child.component).toEqual(component.location)

      if (child.origin !== 'authored') {
        throw new Error('Expected authored child markup')
      }

      expect(child.location.uri).toBe(appUri)
    }
  })

  it('preserves authored external template markup for each component owner', async () => {
    const result = await analyzeProject()
    const templateUri = 'file:///tests/fixtures/projects/angular/templates/card.html'

    expect(result.externalTemplates).toHaveLength(2)

    for (const template of result.externalTemplates) {
      expect(template.result.elements).toHaveLength(1)

      const article = template.result.elements?.[0]

      if (!article || article.origin !== 'authored') {
        throw new Error('Expected the authored article element')
      }

      expect(article).toMatchObject({
        tagName: 'article',
        structure: 'template',
        component: template.reference.component,
        location: { uri: templateUri },
      })

      expect(article.children.map(({ tagName }) => tagName)).toEqual(['h2', 'span', 'div'])

      const classAttribute = article.attributes.find(({ name }) => name === 'class')

      expect(classAttribute?.value).toBe('card surface')

      if (!classAttribute?.valueLocation) {
        throw new Error('Expected an authored class attribute value location')
      }

      expect(readFixtureLocation(angularFixture, classAttribute.valueLocation)).toBe(
        'c&#97;rd surface',
      )

      for (const child of article.children) {
        expect(child.component).toEqual(template.reference.component)

        if (child.origin !== 'authored') {
          throw new Error('Expected authored child markup')
        }

        expect(child.location.uri).toBe(templateUri)
      }

      const document = angularFixture.documents.find(({ uri }) => uri === templateUri)

      expect(readFixtureLocation(angularFixture, article.location)).toBe(document?.content.trim())
    }
  })
  it('preserves static, possible and unresolved class evidence across the project', async () => {
    const result = await analyzeProject()
    const references = result.findings.classes.references

    expect(references).toHaveLength(19)

    expect(
      references
        .filter((reference) => reference.kind === 'static')
        .map(({ name }) => name)
        .sort(),
    ).toEqual([
      'card',
      'card',
      'card-title',
      'card-title',
      'dashboard',
      'surface',
      'surface',
      'surface',
      'title',
    ])

    expect(
      references
        .filter((reference) => reference.kind === 'possible')
        .map(({ name }) => name)
        .sort(),
    ).toEqual(['active', 'active', 'offline', 'offline', 'online', 'online', 'ready'])

    expect(
      references
        .filter((reference) => reference.kind === 'unresolved')
        .map(({ expression }) => expression),
    ).toEqual(['classes', 'classes', 'classes'])
  })

  it('preserves class evidence independently for each component owner', async () => {
    const result = await analyzeProject()
    const declarations = result.findings.components.declarations
    const references = result.findings.classes.references

    for (const declaration of declarations) {
      const ownedReferences = references.filter(
        ({ component }) =>
          component?.uri === declaration.location.uri &&
          component.range.start.offset === declaration.location.range.start.offset &&
          component.range.end.offset === declaration.location.range.end.offset,
      )

      const isApp = declaration.name === 'App'

      expect(ownedReferences).toHaveLength(isApp ? 5 : 7)

      expect(
        ownedReferences
          .filter((reference) => reference.kind === 'static')
          .map(({ name }) => name)
          .sort(),
      ).toEqual(isApp ? ['dashboard', 'surface', 'title'] : ['card', 'card-title', 'surface'])

      expect(
        ownedReferences
          .filter((reference) => reference.kind === 'possible')
          .map(({ name }) => name)
          .sort(),
      ).toEqual(isApp ? ['ready'] : ['active', 'offline', 'online'])

      expect(
        ownedReferences
          .filter((reference) => reference.kind === 'unresolved')
          .map(({ expression }) => expression),
      ).toEqual(['classes'])
    }
  })

  it('maps every class reference back to its original authored source', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const references = result.findings.classes.references

    for (const reference of references) {
      const authored = readFixtureLocation(angularFixture, reference.location)

      if (reference.kind === 'unresolved') {
        expect(authored).toBe('classes')
        continue
      }

      if (reference.name === 'surface' && reference.location.uri === `${rootUri}App.ts`) {
        expect(authored).toBe(String.raw`surf\u0061ce`)
      } else if (reference.name === 'card') {
        expect(reference.location.uri).toBe(`${rootUri}templates/card.html`)
        expect(authored).toBe('c&#97;rd')
      } else {
        expect(authored).toBe(reference.name)
      }
    }
  })

  it('excludes superseded standalone HTML diagnostics from project diagnostics', async () => {
    const result = await analyzeProject()
    const templateUri = 'file:///tests/fixtures/projects/angular/templates/card.html'

    const standalone = result.documents.find(({ result }) => result.documentUri === templateUri)

    expect(standalone).toMatchObject({
      adapterId: 'html',
      result: {
        status: 'partial',
        diagnostics: [{ code: 'html-missing-doctype' }],
      },
    })

    expect(result.diagnostics.map(({ code }) => code)).not.toContain('html-missing-doctype')

    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'core-unsupported-project-language',
          severity: 'warning',
          source: 'core',
          location: expect.objectContaining({
            uri: 'file:///tests/fixtures/projects/angular/styles/tokens.scss',
          }),
        }),
      ]),
    )
  })

  it('uses contextual class evidence instead of standalone HTML class evidence', async () => {
    const result = await analyzeProject()
    const templateUri = 'file:///tests/fixtures/projects/angular/templates/card.html'

    const standalone = result.documents.find(({ result }) => result.documentUri === templateUri)

    if (!standalone || standalone.kind !== 'framework') {
      throw new Error('Expected standalone HTML analysis')
    }

    expect(standalone.result.classReferences.length).toBeGreaterThan(0)

    const contextualReferences = result.externalTemplates.flatMap(
      ({ result }) => result.classReferences,
    )

    const effectiveReferences = result.findings.classes.references.filter(
      ({ location }) => location.uri === templateUri,
    )

    expect(effectiveReferences).toHaveLength(14)
    expect(effectiveReferences).toHaveLength(contextualReferences.length)

    expect(effectiveReferences).toEqual(expect.arrayContaining([...contextualReferences]))

    expect(effectiveReferences.every(({ component }) => component !== undefined)).toBe(true)

    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)

    expect(result.contextualFindings.components).toEqual(result.findings.components)
  })

  it('analyzes embedded styles with their original component ownership', async () => {
    const result = await analyzeProject()
    const app = result.findings.components.declarations.find(({ name }) => name === 'App')

    if (!app) {
      throw new Error('Expected App component declaration')
    }

    expect(result.embeddedStyles).toHaveLength(2)

    for (const { block, adapterId, result: analysis } of result.embeddedStyles) {
      expect(adapterId).toBe('css')
      expect(block.languageId).toBe('css')
      expect(block.component).toEqual(app.location)
      expect(block.location.uri).toBe(app.location.uri)
      expect(block.scopes).toEqual([{ kind: 'component', owner: app.location }])
      expect(analysis.documentUri).toBe(app.location.uri)
      expect(analysis.status).toBe('complete')
      expect(analysis.diagnostics).toEqual([])
    }

    expect(
      result.embeddedStyles.map(({ block }) => readFixtureLocation(angularFixture, block.location)),
    ).toEqual([
      '@import "./styles/shared.css";',
      String.raw`.dashb\u006fard { color: var(--text-color); }\n.surface { padding: 1rem; }`,
    ])
  })

  it('maps decoded embedded CSS findings to their authored TypeScript source', async () => {
    const result = await analyzeProject()
    const embedded = result.embeddedStyles.find(({ block }) => block.mappedContent !== undefined)

    if (!embedded) {
      throw new Error('Expected decoded embedded stylesheet')
    }

    expect(embedded.block.mappedContent?.value).toBe(
      '.dashboard { color: var(--text-color); }\n.surface { padding: 1rem; }',
    )

    const analysis = embedded.result

    expect(analysis.rules).toHaveLength(2)

    expect(analysis.rules.map(({ selectors }) => selectors.map(({ text }) => text))).toEqual([
      ['.dashboard'],
      ['.surface'],
    ])

    expect(
      analysis.rules.map(({ location }) => readFixtureLocation(angularFixture, location)),
    ).toEqual([
      String.raw`.dashb\u006fard { color: var(--text-color); }`,
      '.surface { padding: 1rem; }',
    ])

    expect(
      analysis.classDefinitions.map(({ name, location }) => ({
        name,
        authored: readFixtureLocation(angularFixture, location),
      })),
    ).toEqual([
      { name: 'dashboard', authored: String.raw`.dashb\u006fard` },
      { name: 'surface', authored: '.surface' },
    ])

    for (const rule of analysis.rules) {
      expect(rule.location.uri).toBe(embedded.block.location.uri)
      expect(rule.location.range.start.line).toBe(embedded.block.location.range.start.line)
      expect(rule.scopes).toEqual(embedded.block.scopes)
    }

    if (!analysis.customProperties) {
      throw new Error('Expected embedded custom property findings')
    }

    expect(
      analysis.customProperties.references.map(({ name, location, functionLocation }) => ({
        name,
        authored: readFixtureLocation(angularFixture, location),
        authoredFunction: readFixtureLocation(angularFixture, functionLocation),
      })),
    ).toEqual([
      {
        name: '--text-color',
        authored: '--text-color',
        authoredFunction: 'var(--text-color)',
      },
    ])
  })

  it('preserves external stylesheet references and their component owners', async () => {
    const result = await analyzeProject()
    const { declarations } = result.findings.components

    const references = result.documents.flatMap((analysis) =>
      analysis.kind === 'framework' ? (analysis.result.externalStyleReferences ?? []) : [],
    )

    const expected = [
      ['App', './styles/tokens.scss', 'scss'],
      ['StatusCard', '../styles/card.css', 'css'],
      ['StatusCard', '../styles/shared.css', 'css'],
      ['StatusSummary', '../styles/card.css', 'css'],
    ] as const

    expect(references).toHaveLength(expected.length)

    for (const [index, [name, specifier, languageId]] of expected.entries()) {
      const component = declarations.find((candidate) => candidate.name === name)
      const reference = references[index]

      if (!component || !reference) {
        throw new Error(`Expected stylesheet reference for ${name}`)
      }

      expect(reference).toMatchObject({
        specifier,
        languageId,
        component: component.location,
        scopes: [{ kind: 'component', owner: component.location }],
      })

      expect(reference.location.uri).toBe(component.location.uri)
      expect(reference.specifierLocation.uri).toBe(component.location.uri)

      expect(readFixtureLocation(angularFixture, reference.specifierLocation)).toBe(specifier)
    }
  })

  it('analyzes external stylesheets independently for each component context', async () => {
    const result = await analyzeProject()
    const { declarations } = result.findings.components
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const expected = [
      ['StatusCard', 'card.css', 5],
      ['StatusCard', 'shared.css', 3],
      ['StatusSummary', 'card.css', 5],
    ] as const

    expect(result.externalStyles).toHaveLength(expected.length)

    for (const [index, [name, filename, ruleCount]] of expected.entries()) {
      const component = declarations.find((candidate) => candidate.name === name)
      const external = result.externalStyles[index]

      if (!component || !external) {
        throw new Error(`Expected external stylesheet analysis for ${name}`)
      }

      const targetUri = `${rootUri}styles/${filename}`

      expect(external).toMatchObject({
        importerUri: component.location.uri,
        targetUri,
        adapterId: 'css',
        reference: {
          component: component.location,
          scopes: [{ kind: 'component', owner: component.location }],
        },
        result: {
          documentUri: targetUri,
          status: 'complete',
          diagnostics: [],
        },
      })

      expect(external.result.rules).toHaveLength(ruleCount)
      expect(external.result.classDefinitions).toHaveLength(ruleCount)

      for (const rule of external.result.rules) {
        expect(rule.location.uri).toBe(targetUri)
        expect(rule.scopes).toEqual(external.reference.scopes)

        for (const selector of rule.selectors) {
          expect(readFixtureLocation(angularFixture, selector.location)).toBe(selector.text)
        }
      }

      for (const definition of external.result.classDefinitions) {
        expect(definition.location.uri).toBe(targetUri)
        expect(definition.scopes).toEqual(external.reference.scopes)
      }
    }
  })

  it('preserves independent stylesheet import chains and their originating contexts', async () => {
    const result = await analyzeProject()
    const { declarations } = result.findings.components
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const expected = [
      ['App', 'embedded', ['shared.css'], 3],
      ['App', 'embedded', ['shared.css', 'tokens.css'], 1],
      ['StatusCard', 'external', ['tokens.css'], 1],
      ['StatusCard', 'external', ['tokens.css'], 1],
      ['StatusSummary', 'external', ['tokens.css'], 1],
    ] as const

    expect(result.importedStyles).toHaveLength(expected.length)

    for (const [index, [name, kind, chain, ruleCount]] of expected.entries()) {
      const component = declarations.find((candidate) => candidate.name === name)
      const imported = result.importedStyles[index]

      if (!component || !imported) {
        throw new Error(`Expected imported stylesheet context for ${name}`)
      }

      expect(imported.origin.kind).toBe(kind)
      expect(imported.origin.importerUri).toBe(component.location.uri)

      const origin =
        imported.origin.kind === 'embedded' ? imported.origin.block : imported.origin.reference

      expect(origin.component).toEqual(component.location)
      expect(origin.scopes).toEqual([{ kind: 'component', owner: component.location }])

      expect(imported.importChain.map(({ targetUri }) => targetUri)).toEqual(
        chain.map((filename) => `${rootUri}styles/${filename}`),
      )

      expect(imported.targetUri).toBe(`${rootUri}styles/${chain[chain.length - 1]}`)

      expect(imported.adapterId).toBe('css')
      expect(imported.result.documentUri).toBe(imported.targetUri)
      expect(imported.result.status).toBe('complete')
      expect(imported.result.diagnostics).toEqual([])
      expect(imported.result.rules).toHaveLength(ruleCount)

      for (const rule of imported.result.rules) {
        expect(rule.location.uri).toBe(imported.targetUri)
        expect(rule.scopes).toEqual(origin.scopes)
      }
    }

    expect(
      result.importedStyles.flatMap(({ origin }) =>
        origin.kind === 'external' ? [origin.reference.specifier] : [],
      ),
    ).toEqual(['../styles/card.css', '../styles/shared.css', '../styles/card.css'])
  })

  it('preserves authored stylesheet import locations throughout dependency chains', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const expectedImporters = [
      ['App.ts'],
      ['App.ts', 'styles/shared.css'],
      ['styles/card.css'],
      ['styles/shared.css'],
      ['styles/card.css'],
    ]

    expect(
      result.importedStyles.map(({ importChain }) =>
        importChain.map(({ importerUri }) => importerUri),
      ),
    ).toEqual(expectedImporters.map((chain) => chain.map((filename) => `${rootUri}${filename}`)))

    for (const { importChain } of result.importedStyles) {
      for (const { importerUri, reference } of importChain) {
        expect(reference.location.uri).toBe(importerUri)
        expect(reference.specifierLocation.uri).toBe(importerUri)
        expect(reference.placement).toBe('leading')

        const authoredImport =
          importerUri === `${rootUri}App.ts`
            ? '@import "./styles/shared.css";'
            : "@import './tokens.css';"

        expect(readFixtureLocation(angularFixture, reference.location)).toBe(authoredImport)

        const quotedSpecifier =
          importerUri === `${rootUri}App.ts`
            ? `"${reference.specifier}"`
            : `'${reference.specifier}'`

        expect(readFixtureLocation(angularFixture, reference.specifierLocation)).toBe(
          quotedSpecifier,
        )
      }
    }
  })

  it('deduplicates equivalent stylesheet rules while preserving distinct scopes', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const { declarations } = result.findings.components
    const app = declarations.find(({ name }) => name === 'App')
    const card = declarations.find(({ name }) => name === 'StatusCard')
    const summary = declarations.find(({ name }) => name === 'StatusSummary')

    if (!app || !card || !summary) {
      throw new Error('Expected all Angular component declarations')
    }

    const appScope = { kind: 'component' as const, owner: app.location }
    const cardScope = { kind: 'component' as const, owner: card.location }
    const summaryScope = { kind: 'component' as const, owner: summary.location }

    const standaloneRules = [
      ['styles/card.css', '.card'],
      ['styles/card.css', '.card-title'],
      ['styles/card.css', '.active'],
      ['styles/card.css', '.online'],
      ['styles/card.css', '.offline'],
      ['styles/shared.css', '.surface'],
      ['styles/shared.css', '.title'],
      ['styles/shared.css', '.ready'],
      ['styles/tokens.css', ':root'],
    ] as const

    const baseRules = [
      ...standaloneRules.map(([source, selector]) => ({
        source,
        selectors: [selector],
        scopes: [{ kind: 'global' }],
      })),
      {
        source: 'App.ts',
        selectors: ['.dashboard'],
        scopes: [appScope],
      },
      {
        source: 'App.ts',
        selectors: ['.surface'],
        scopes: [appScope],
      },
    ]

    const contextualRules = [
      ...baseRules,
      ...standaloneRules.flatMap(([source, selector]) => {
        const scopes =
          source === 'styles/card.css'
            ? [cardScope, summaryScope]
            : source === 'styles/shared.css'
              ? [appScope, cardScope]
              : [appScope, cardScope, summaryScope]

        return scopes.map((scope) => ({
          source,
          selectors: [selector],
          scopes: [scope],
        }))
      }),
    ]

    for (const [findings, expected] of [
      [result.findings, baseRules],
      [result.contextualFindings, contextualRules],
    ] as const) {
      const actual = findings.styleRules.map((rule) => ({
        source: rule.location.uri.replace(rootUri, ''),
        selectors: rule.selectors.map(({ text }) => text),
        scopes: rule.scopes,
      }))

      expect(actual).toHaveLength(expected.length)
      expect(actual).toEqual(expect.arrayContaining(expected))
      expect(findings.embeddedStyleBlocks).toHaveLength(2)
    }

    expect(result.contextualFindings.embeddedStyleBlocks).toEqual(
      result.findings.embeddedStyleBlocks,
    )
  })

  it('deduplicates equivalent class definitions while preserving distinct scopes', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const { declarations } = result.findings.components
    const app = declarations.find(({ name }) => name === 'App')
    const card = declarations.find(({ name }) => name === 'StatusCard')
    const summary = declarations.find(({ name }) => name === 'StatusSummary')

    if (!app || !card || !summary) {
      throw new Error('Expected all Angular component declarations')
    }

    const appScope = { kind: 'component' as const, owner: app.location }
    const cardScope = { kind: 'component' as const, owner: card.location }
    const summaryScope = { kind: 'component' as const, owner: summary.location }

    const standaloneDefinitions = [
      ['styles/card.css', 'card'],
      ['styles/card.css', 'card-title'],
      ['styles/card.css', 'active'],
      ['styles/card.css', 'online'],
      ['styles/card.css', 'offline'],
      ['styles/shared.css', 'surface'],
      ['styles/shared.css', 'title'],
      ['styles/shared.css', 'ready'],
    ] as const

    const baseDefinitions = [
      ...standaloneDefinitions.map(([source, name]) => ({
        source,
        name,
        scopes: [{ kind: 'global' }],
      })),
      {
        source: 'App.ts',
        name: 'dashboard',
        scopes: [appScope],
      },
      {
        source: 'App.ts',
        name: 'surface',
        scopes: [appScope],
      },
    ]

    const contextualDefinitions = [
      ...baseDefinitions,
      ...standaloneDefinitions.flatMap(([source, name]) => {
        const scopes =
          source === 'styles/card.css'
            ? [cardScope, summaryScope]
            : source === 'styles/shared.css'
              ? [appScope, cardScope]
              : [appScope, cardScope, summaryScope]

        return scopes.map((scope) => ({
          source,
          name,
          scopes: [scope],
        }))
      }),
    ]

    for (const [findings, expected] of [
      [result.findings, baseDefinitions],
      [result.contextualFindings, contextualDefinitions],
    ] as const) {
      const actual = findings.classes.definitions.map((definition) => ({
        source: definition.location.uri.replace(rootUri, ''),
        name: definition.name,
        scopes: definition.scopes,
      }))

      expect(actual).toHaveLength(expected.length)
      expect(actual).toEqual(expect.arrayContaining(expected))
    }
  })

  it('deduplicates equivalent custom property evidence while preserving distinct scopes', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const { declarations } = result.findings.components
    const app = declarations.find(({ name }) => name === 'App')
    const card = declarations.find(({ name }) => name === 'StatusCard')
    const summary = declarations.find(({ name }) => name === 'StatusSummary')

    if (!app || !card || !summary) {
      throw new Error('Expected all Angular component declarations')
    }

    const appScope = { kind: 'component' as const, owner: app.location }
    const cardScope = { kind: 'component' as const, owner: card.location }
    const summaryScope = { kind: 'component' as const, owner: summary.location }

    const standaloneDefinitions = ['--spacing', '--text-color', '--surface-color']

    const standaloneReferences = [
      ['styles/card.css', '--spacing'],
      ['styles/card.css', '--text-color'],
      ['styles/shared.css', '--surface-color'],
    ] as const

    const globalScope = { kind: 'global' as const }

    for (const [findings, contextual] of [
      [result.findings, false],
      [result.contextualFindings, true],
    ] as const) {
      const definitionScopes = contextual
        ? [globalScope, appScope, cardScope, summaryScope]
        : [globalScope]

      const expectedDefinitions = definitionScopes.flatMap((scope) =>
        standaloneDefinitions.map((name) => ({
          source: 'styles/tokens.css',
          name,
          scopes: [scope],
        })),
      )

      const expectedReferences = [
        ...standaloneReferences.flatMap(([source, name]) => {
          const scopes = !contextual
            ? [globalScope]
            : source === 'styles/card.css'
              ? [globalScope, cardScope, summaryScope]
              : [globalScope, appScope, cardScope]

          return scopes.map((scope) => ({
            source,
            name,
            scopes: [scope],
          }))
        }),
        {
          source: 'App.ts',
          name: '--text-color',
          scopes: [appScope],
        },
      ]

      const definitions = findings.customProperties.definitions.map((definition) => ({
        source: definition.location.uri.replace(rootUri, ''),
        name: definition.name,
        scopes: definition.context.scopes,
      }))

      const references = findings.customProperties.references.map((reference) => ({
        source: reference.location.uri.replace(rootUri, ''),
        name: reference.name,
        scopes: reference.context.scopes,
      }))

      expect(definitions).toHaveLength(expectedDefinitions.length)
      expect(definitions).toEqual(expect.arrayContaining(expectedDefinitions))

      expect(references).toHaveLength(expectedReferences.length)
      expect(references).toEqual(expect.arrayContaining(expectedReferences))
    }
  })

  it('preserves all authored resource relationships independently', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'

    const expected = [
      ['App.ts', 'stylesheet-import', './styles/shared.css', 'resolved', 'styles/shared.css'],
      [
        'App.ts',
        'external-style',
        './styles/tokens.scss',
        'unsupported-language',
        'styles/tokens.scss',
      ],
      [
        'components/StatusCard.ts',
        'external-template',
        '../templates/card.html',
        'resolved',
        'templates/card.html',
      ],
      [
        'components/StatusCard.ts',
        'external-style',
        '../styles/card.css',
        'resolved',
        'styles/card.css',
      ],
      [
        'components/StatusCard.ts',
        'external-style',
        '../styles/shared.css',
        'resolved',
        'styles/shared.css',
      ],
      [
        'components/StatusCard.ts',
        'external-template',
        '../templates/card.html',
        'resolved',
        'templates/card.html',
      ],
      [
        'components/StatusCard.ts',
        'external-style',
        '../styles/card.css',
        'resolved',
        'styles/card.css',
      ],
      ['styles/card.css', 'stylesheet-import', './tokens.css', 'resolved', 'styles/tokens.css'],
      ['styles/shared.css', 'stylesheet-import', './tokens.css', 'resolved', 'styles/tokens.css'],
    ] as const

    expect(result.resourceRelationships).toHaveLength(expected.length)

    expect(
      result.resourceRelationships.map(({ importerUri, resource, target }) => ({
        importerUri,
        kind: resource.kind,
        specifier: resource.reference.specifier,
        target,
      })),
    ).toEqual(
      expected.map(([importer, kind, specifier, targetKind, target]) => ({
        importerUri: `${rootUri}${importer}`,
        kind,
        specifier,
        target: {
          kind: targetKind,
          uri: `${rootUri}${target}`,
          ...(targetKind === 'unsupported-language' ? { languageId: 'scss' } : {}),
        },
      })),
    )
  })

  it('reports unsupported stylesheets without losing supported styling evidence', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/angular/'
    const unsupportedUri = `${rootUri}styles/tokens.scss`

    const relationship = result.resourceRelationships.find(
      ({ target }) => target.kind === 'unsupported-language' && target.uri === unsupportedUri,
    )

    if (!relationship || relationship.resource.kind !== 'external-style') {
      throw new Error('Expected unsupported external SCSS stylesheet')
    }

    expect(result.status).toBe('partial')

    expect(relationship.resource.reference).toMatchObject({
      specifier: './styles/tokens.scss',
      languageId: 'scss',
    })

    expect(result.unsupportedDocuments).toEqual(
      angularFixture.documents.filter(({ uri }) => uri === unsupportedUri),
    )

    expect(result.diagnostics).toEqual([
      {
        code: 'core-unsupported-project-language',
        severity: 'warning',
        message: 'No analysis adapter supports language: scss',
        source: 'core',
        location: {
          uri: unsupportedUri,
          range: {
            start: { line: 0, column: 0, offset: 0 },
            end: { line: 0, column: 0, offset: 0 },
          },
        },
      },
      {
        code: 'core-resource-unsupported-language',
        severity: 'warning',
        message: 'Unsupported stylesheet language (scss): ./styles/tokens.scss',
        source: 'core',
        location: relationship.resource.reference.location,
      },
    ])

    expect(readFixtureLocation(angularFixture, relationship.resource.reference.location)).toBe(
      "styleUrl: './styles/tokens.scss'",
    )

    expect(result.embeddedStyles).toHaveLength(2)
    expect(result.externalStyles).toHaveLength(3)
    expect(result.externalTemplates).toHaveLength(2)
    expect(result.importedStyles).toHaveLength(5)

    for (const { result: analysis } of [
      ...result.embeddedStyles,
      ...result.externalStyles,
      ...result.externalTemplates,
      ...result.importedStyles,
    ]) {
      expect(analysis.status).toBe('complete')
      expect(analysis.diagnostics).toEqual([])
    }

    for (const findings of [result.findings, result.contextualFindings]) {
      expect(findings.styleRules.some(({ location }) => location.uri === unsupportedUri)).toBe(
        false,
      )

      expect(findings.classes.definitions.some(({ name }) => name === 'preprocessor-only')).toBe(
        false,
      )
    }
  })
})

describe('Angular project failure handling', () => {
  it('preserves available component resources alongside missing resources', async () => {
    const rootUri = 'file:///tests/fixtures/projects/angular-missing/'
    const componentUri = `${rootUri}Components.ts`
    const templateUri = `${rootUri}available.html`
    const stylesheetUri = `${rootUri}available.css`

    const project = {
      name: 'angular-missing',
      documents: [
        {
          uri: componentUri,
          languageId: 'typescript',
          content: `
            import { Component } from '@angular/core'

            @Component({
              templateUrl: './missing.html',
              styleUrl: './missing.css',
            })
            class MissingResources {}

            @Component({
              templateUrl: './available.html',
              styleUrl: './available.css',
            })
            class AvailableResources {}
          `,
        },
        {
          uri: templateUri,
          languageId: 'html',
          content: '<article class="card" [class.active]="enabled"></article>',
        },
        {
          uri: stylesheetUri,
          languageId: 'css',
          content: '.card { color: red; } .active { color: green; }',
        },
      ],
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([])

    expect(
      result.documents.map(({ adapterId, result }) => ({
        adapterId,
        uri: result.documentUri,
        status: result.status,
      })),
    ).toEqual([
      { adapterId: 'angular', uri: componentUri, status: 'complete' },
      { adapterId: 'html', uri: templateUri, status: 'partial' },
      { adapterId: 'css', uri: stylesheetUri, status: 'complete' },
    ])

    const declarations = result.findings.components.declarations

    expect(declarations.map(({ name }) => name)).toEqual(['MissingResources', 'AvailableResources'])

    const [missing, available] = declarations

    if (!missing || !available) {
      throw new Error('Expected both Angular component declarations')
    }

    const expected = [
      ['external-template', './missing.html', 'missing', 'missing.html', missing],
      ['external-style', './missing.css', 'missing', 'missing.css', missing],
      ['external-template', './available.html', 'resolved', 'available.html', available],
      ['external-style', './available.css', 'resolved', 'available.css', available],
    ] as const

    expect(result.resourceRelationships).toHaveLength(expected.length)

    for (const [index, [kind, specifier, targetKind, filename, owner]] of expected.entries()) {
      const relationship = result.resourceRelationships[index]

      if (!relationship) {
        throw new Error(`Expected resource relationship for ${specifier}`)
      }

      expect(relationship).toMatchObject({
        importerUri: componentUri,
        resource: {
          kind,
          reference: {
            specifier,
            component: owner.location,
          },
        },
        target: {
          kind: targetKind,
          uri: `${rootUri}${filename}`,
        },
      })
    }

    const missingRelationships = result.resourceRelationships.filter(
      ({ target }) => target.kind === 'missing',
    )

    expect(missingRelationships).toHaveLength(2)

    expect(result.diagnostics).toEqual(
      missingRelationships.map(({ resource }) => ({
        code: 'core-resource-missing',
        severity: 'warning',
        message: `Resource missing: ${resource.reference.specifier}`,
        source: 'core',
        location: resource.reference.location,
      })),
    )

    expect(
      missingRelationships.map(({ resource }) =>
        readFixtureLocation(project, resource.reference.location),
      ),
    ).toEqual(["templateUrl: './missing.html'", "styleUrl: './missing.css'"])

    expect(result.externalTemplates).toMatchObject([
      {
        targetUri: templateUri,
        adapterId: 'angular',
        reference: { component: available.location },
        result: { status: 'complete', diagnostics: [] },
      },
    ])

    expect(result.externalStyles).toMatchObject([
      {
        targetUri: stylesheetUri,
        adapterId: 'css',
        reference: {
          component: available.location,
          scopes: [{ kind: 'component', owner: available.location }],
        },
        result: { status: 'complete', diagnostics: [] },
      },
    ])

    expect(result.embeddedStyles).toEqual([])
    expect(result.importedStyles).toEqual([])

    expect(result.findings.classes.references).toMatchObject([
      {
        kind: 'static',
        name: 'card',
        component: available.location,
        location: { uri: templateUri },
      },
      {
        kind: 'possible',
        name: 'active',
        component: available.location,
        location: { uri: templateUri },
      },
    ])

    expect(result.findings.classes.definitions.map(({ name }) => name).sort()).toEqual([
      'active',
      'card',
    ])

    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)

    expect(result.contextualFindings.components).toEqual(result.findings.components)
  })

  it('isolates fatal document failures and preserves recovered styling evidence', async () => {
    const rootUri = 'file:///tests/fixtures/projects/angular-recovery/'
    const invalidUri = `${rootUri}Invalid.ts`
    const recoveredUri = `${rootUri}Recovered.ts`
    const healthyUri = `${rootUri}Healthy.ts`

    const project = {
      name: 'angular-recovery',
      documents: [
        {
          uri: invalidUri,
          languageId: 'typescript',
          content: 'const value =',
        },
        {
          uri: recoveredUri,
          languageId: 'typescript',
          content: `
            import { Component } from '@angular/core'

            @Component({
              template: '<div class="card"></span></div>',
              styles: '.card { color: red; }',
            })
            class RecoveredComponent {}
          `,
        },
        {
          uri: healthyUri,
          languageId: 'typescript',
          content: `
            import { Component } from '@angular/core'

            @Component({
              template: '<section class="healthy"></section>',
              styles: '.healthy { color: green; }',
            })
            class HealthyComponent {}
          `,
        },
      ],
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.resourceRelationships).toEqual([])
    expect(result.externalTemplates).toEqual([])
    expect(result.externalStyles).toEqual([])
    expect(result.importedStyles).toEqual([])

    expect(
      result.documents.map(({ adapterId, result }) => ({
        adapterId,
        uri: result.documentUri,
        status: result.status,
      })),
    ).toEqual([
      { adapterId: 'angular', uri: invalidUri, status: 'failed' },
      { adapterId: 'angular', uri: recoveredUri, status: 'partial' },
      { adapterId: 'angular', uri: healthyUri, status: 'complete' },
    ])

    const invalid = result.documents.find(({ result }) => result.documentUri === invalidUri)

    if (!invalid || invalid.kind !== 'framework') {
      throw new Error('Expected failed Angular document analysis')
    }

    expect(invalid.result.classReferences).toEqual([])
    expect(invalid.result.styleBlocks).toEqual([])
    expect(invalid.result).not.toHaveProperty('elements')
    expect(invalid.result).not.toHaveProperty('componentDeclarations')

    expect(result.diagnostics).toMatchObject([
      {
        code: 'angular-parse-failed',
        severity: 'error',
        source: 'angular',
        location: {
          uri: invalidUri,
          range: {
            start: { line: 0, column: 13, offset: 13 },
            end: { line: 0, column: 13, offset: 13 },
          },
        },
      },
      {
        code: 'angular-template-parse-error',
        severity: 'error',
        source: 'angular',
        location: { uri: recoveredUri },
      },
    ])

    const templateDiagnostic = result.diagnostics[1]

    if (!templateDiagnostic?.location) {
      throw new Error('Expected authored template diagnostic location')
    }

    expect(readFixtureLocation(project, templateDiagnostic.location)).toBe('</span>')

    expect(result.diagnostics).toEqual(result.documents.flatMap(({ result }) => result.diagnostics))

    const declarations = result.findings.components.declarations

    expect(declarations.map(({ name }) => name)).toEqual(['RecoveredComponent', 'HealthyComponent'])

    const [recovered, healthy] = declarations

    if (!recovered || !healthy) {
      throw new Error('Expected recovered and healthy component declarations')
    }

    const expected = [
      [recovered, recoveredUri, 'partial', 'div', 'card', '.card { color: red; }'],
      [healthy, healthyUri, 'complete', 'section', 'healthy', '.healthy { color: green; }'],
    ] as const

    expect(result.embeddedStyles).toHaveLength(2)

    for (const [owner, uri, status, tagName, className, css] of expected) {
      const document = result.documents.find(({ result }) => result.documentUri === uri)

      if (!document || document.kind !== 'framework') {
        throw new Error(`Expected Angular analysis for ${uri}`)
      }

      expect(document.result.status).toBe(status)

      expect(document.result.elements).toMatchObject([
        {
          origin: 'authored',
          structure: 'template',
          tagName,
          component: owner.location,
          location: { uri },
        },
      ])

      expect(document.result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: className,
          component: owner.location,
          location: { uri },
        },
      ])

      const embedded = result.embeddedStyles.find(({ block }) => block.location.uri === uri)

      if (!embedded) {
        throw new Error(`Expected embedded stylesheet for ${uri}`)
      }

      expect(embedded).toMatchObject({
        adapterId: 'css',
        block: {
          component: owner.location,
          scopes: [{ kind: 'component', owner: owner.location }],
        },
        result: {
          documentUri: uri,
          status: 'complete',
          diagnostics: [],
        },
      })

      expect(readFixtureLocation(project, embedded.block.location)).toBe(css)
      expect(embedded.result.rules).toHaveLength(1)

      expect(
        embedded.result.rules.map(({ location }) => readFixtureLocation(project, location)),
      ).toEqual([css])
    }

    for (const findings of [result.findings, result.contextualFindings]) {
      expect(findings.components.declarations).toEqual(declarations)

      expect(findings.classes.references).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: recovered.location,
          location: { uri: recoveredUri },
        },
        {
          kind: 'static',
          name: 'healthy',
          component: healthy.location,
          location: { uri: healthyUri },
        },
      ])

      expect(
        findings.classes.references.map(({ location }) => readFixtureLocation(project, location)),
      ).toEqual(['card', 'healthy'])

      expect(findings.classes.definitions.map(({ name }) => name)).toEqual(['card', 'healthy'])

      expect(
        findings.classes.definitions.map(({ location }) => readFixtureLocation(project, location)),
      ).toEqual(['.card', '.healthy'])

      expect(findings.styleRules).toHaveLength(2)
      expect(findings.embeddedStyleBlocks).toHaveLength(2)
    }
  })

  it('prefers recovered Angular template evidence over standalone HTML interpretation', async () => {
    const rootUri = 'file:///tests/fixtures/projects/angular-contextual-recovery/'
    const componentUri = `${rootUri}Card.ts`
    const templateUri = `${rootUri}card.html`
    const stylesheetUri = `${rootUri}card.css`
    const templateContent = '<div class="card"></span></div>'

    const project = {
      name: 'angular-contextual-recovery',
      documents: [
        {
          uri: componentUri,
          languageId: 'typescript',
          content: `
            import { Component } from '@angular/core'

            @Component({
              templateUrl: './card.html',
              styleUrl: './card.css',
            })
            class CardComponent {}
          `,
        },
        {
          uri: templateUri,
          languageId: 'html',
          content: templateContent,
        },
        {
          uri: stylesheetUri,
          languageId: 'css',
          content: '.card { color: red; }',
        },
      ],
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([])

    expect(
      result.documents.map(({ adapterId, result }) => ({
        adapterId,
        uri: result.documentUri,
        status: result.status,
      })),
    ).toEqual([
      { adapterId: 'angular', uri: componentUri, status: 'complete' },
      { adapterId: 'html', uri: templateUri, status: 'partial' },
      { adapterId: 'css', uri: stylesheetUri, status: 'complete' },
    ])

    const standalone = result.documents.find(({ result }) => result.documentUri === templateUri)

    if (!standalone || standalone.kind !== 'framework') {
      throw new Error('Expected standalone HTML analysis')
    }

    expect(standalone.result.diagnostics).toMatchObject([
      {
        code: 'html-missing-doctype',
        severity: 'error',
        source: 'html',
        location: { uri: templateUri },
      },
    ])

    expect(standalone.result.classReferences).toMatchObject([
      {
        kind: 'static',
        name: 'card',
        location: { uri: templateUri },
      },
    ])

    expect(standalone.result.classReferences[0]?.component).toBeUndefined()

    const declarations = result.findings.components.declarations

    expect(declarations).toHaveLength(1)

    const component = declarations[0]

    if (!component) {
      throw new Error('Expected Angular component declaration')
    }

    expect(component).toMatchObject({
      name: 'CardComponent',
      location: { uri: componentUri },
    })

    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: componentUri,
        resource: {
          kind: 'external-template',
          reference: {
            specifier: './card.html',
            component: component.location,
          },
        },
        target: { kind: 'resolved', uri: templateUri },
      },
      {
        importerUri: componentUri,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: './card.css',
            component: component.location,
          },
        },
        target: { kind: 'resolved', uri: stylesheetUri },
      },
    ])

    expect(result.externalTemplates).toHaveLength(1)

    const template = result.externalTemplates[0]

    if (!template) {
      throw new Error('Expected contextual Angular template analysis')
    }

    expect(template).toMatchObject({
      importerUri: componentUri,
      targetUri: templateUri,
      adapterId: 'angular',
      reference: { component: component.location },
      result: {
        documentUri: templateUri,
        status: 'partial',
      },
    })

    expect(template.result.elements).toMatchObject([
      {
        origin: 'authored',
        structure: 'template',
        tagName: 'div',
        component: component.location,
        location: { uri: templateUri },
        attributes: [{ name: 'class', value: 'card' }],
        children: [],
      },
    ])

    const element = template.result.elements?.[0]

    if (!element || element.origin !== 'authored') {
      throw new Error('Expected recovered authored markup')
    }

    expect(readFixtureLocation(project, element.location)).toBe(templateContent)

    expect(template.result.classReferences).toMatchObject([
      {
        kind: 'static',
        name: 'card',
        component: component.location,
        location: { uri: templateUri },
      },
    ])

    expect(
      template.result.classReferences.map(({ location }) => readFixtureLocation(project, location)),
    ).toEqual(['card'])

    expect(result.diagnostics).toEqual(template.result.diagnostics)

    expect(result.diagnostics).toMatchObject([
      {
        code: 'angular-template-parse-error',
        severity: 'error',
        source: 'angular',
        location: {
          uri: templateUri,
          range: {
            start: { line: 0, column: 18, offset: 18 },
            end: { line: 0, column: 25, offset: 25 },
          },
        },
      },
    ])

    const diagnostic = result.diagnostics[0]

    if (!diagnostic?.location) {
      throw new Error('Expected external template diagnostic location')
    }

    expect(readFixtureLocation(project, diagnostic.location)).toBe('</span>')

    expect(result.externalStyles).toMatchObject([
      {
        targetUri: stylesheetUri,
        adapterId: 'css',
        reference: {
          component: component.location,
          scopes: [{ kind: 'component', owner: component.location }],
        },
        result: {
          documentUri: stylesheetUri,
          status: 'complete',
          diagnostics: [],
        },
      },
    ])

    expect(result.externalStyles[0]?.result.rules).toHaveLength(1)
    expect(result.embeddedStyles).toEqual([])
    expect(result.importedStyles).toEqual([])

    for (const findings of [result.findings, result.contextualFindings]) {
      expect(findings.components.declarations).toEqual(declarations)
      expect(findings.classes.references).toEqual(template.result.classReferences)
    }

    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.contextualFindings.styleRules).toHaveLength(2)

    expect(result.findings.classes.definitions).toMatchObject([
      {
        name: 'card',
        location: { uri: stylesheetUri },
        scopes: [{ kind: 'global' }],
      },
    ])

    expect(result.contextualFindings.classes.definitions).toMatchObject([
      {
        name: 'card',
        location: { uri: stylesheetUri },
        scopes: [{ kind: 'global' }],
      },
      {
        name: 'card',
        location: { uri: stylesheetUri },
        scopes: [{ kind: 'component', owner: component.location }],
      },
    ])

    expect(
      result.contextualFindings.classes.definitions.map(({ location }) =>
        readFixtureLocation(project, location),
      ),
    ).toEqual(['.card', '.card'])
  })
})

describe('Angular mixed encapsulation project', () => {
  it('preserves distinct styling contexts across shared stylesheets and imports', async () => {
    const rootUri = 'file:///tests/fixtures/projects/angular-encapsulation/'
    const componentUri = `${rootUri}Components.ts`
    const stylesheetUri = `${rootUri}shared.css`
    const importedUri = `${rootUri}tokens.css`

    const configurations = [
      ['DefaultComponent', '', 'component'],
      ['EmulatedComponent', 'ViewEncapsulation.Emulated', 'component'],
      ['GlobalComponent', 'ViewEncapsulation.None', 'global'],
      ['OtherGlobalComponent', '2', 'global'],
      ['ShadowComponent', 'ViewEncapsulation.ShadowDom', 'shadow-root'],
      ['UnknownComponent', 'dynamicMode', 'unknown'],
    ] as const

    const project = {
      name: 'angular-encapsulation',
      documents: [
        {
          uri: componentUri,
          languageId: 'typescript',
          content: [
            "import { Component, ViewEncapsulation } from '@angular/core'",
            ...configurations.map(
              ([name, expression]) => `
                @Component({
                  template: '<div class="shared"></div>',
                  styles: '.inline {}',
                  styleUrl: './shared.css',
                  ${expression ? `encapsulation: ${expression},` : ''}
                })
                class ${name} {}
              `,
            ),
          ].join('\n'),
        },
        {
          uri: stylesheetUri,
          languageId: 'css',
          content: '@import "./tokens.css"; .shared { color: var(--color); }',
        },
        {
          uri: importedUri,
          languageId: 'css',
          content: ':root { --color: red; } .token {}',
        },
      ],
    }

    const { analyzer } = createFixtureProjectAnalyzer(project)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const result = update.result
    const { declarations } = result.findings.components

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-unresolved-encapsulation')
    expect(declarations).toHaveLength(6)
    expect(result.embeddedStyles).toHaveLength(6)
    expect(result.externalStyles).toHaveLength(6)
    expect(result.importedStyles).toHaveLength(6)

    const diagnosticLocation = result.diagnostics[0]?.location

    if (!diagnosticLocation) {
      throw new Error('Expected encapsulation diagnostic location')
    }

    expect(readFixtureLocation(project, diagnosticLocation)).toBe('dynamicMode')

    const expectedScopes = configurations.map(([name, , kind]) => {
      const component = declarations.find((declaration) => declaration.name === name)

      if (!component) {
        throw new Error(`Expected component declaration for ${name}`)
      }

      const scope =
        kind === 'component' || kind === 'shadow-root'
          ? { kind, owner: component.location }
          : { kind }

      const embedded = result.embeddedStyles.find(
        ({ block }) =>
          block.component?.range.start.offset === component.location.range.start.offset,
      )

      const external = result.externalStyles.find(
        ({ reference }) =>
          reference.component?.range.start.offset === component.location.range.start.offset,
      )

      const imported = result.importedStyles.find(
        ({ origin }) =>
          origin.kind === 'external' &&
          origin.reference.component?.range.start.offset === component.location.range.start.offset,
      )

      if (!embedded || !external || !imported) {
        throw new Error(`Expected stylesheet interpretations for ${name}`)
      }

      expect(embedded.block.component).toEqual(component.location)
      expect(external.reference.component).toEqual(component.location)

      expect(embedded.block.scopes).toEqual([scope])
      expect(external.reference.scopes).toEqual([scope])

      expect(external.targetUri).toBe(stylesheetUri)
      expect(imported.targetUri).toBe(importedUri)
      expect(imported.importChain).toHaveLength(1)

      for (const analysis of [embedded.result, external.result, imported.result]) {
        expect(analysis.status).toBe('complete')
        expect(analysis.diagnostics).toEqual([])

        for (const rule of analysis.rules) {
          expect(rule.scopes).toEqual([scope])

          for (const selector of rule.selectors) {
            expect(readFixtureLocation(project, selector.location)).toBe(selector.text)
          }
        }

        for (const definition of analysis.classDefinitions) {
          expect(definition.scopes).toEqual([scope])
          expect(readFixtureLocation(project, definition.location)).toBe(`.${definition.name}`)
        }
      }

      return scope
    })

    const distinctScopes = expectedScopes.filter(
      (scope, index) => scope.kind !== 'global' || index === 2,
    )

    expect(distinctScopes).toHaveLength(5)

    for (const [uri, name] of [
      [stylesheetUri, 'shared'],
      [importedUri, 'token'],
    ] as const) {
      const base = result.findings.classes.definitions.filter(
        (definition) => definition.location.uri === uri && definition.name === name,
      )

      const contextual = result.contextualFindings.classes.definitions.filter(
        (definition) => definition.location.uri === uri && definition.name === name,
      )

      expect(base).toHaveLength(1)
      expect(base[0]?.scopes).toEqual([{ kind: 'global' }])

      expect(contextual).toHaveLength(5)
      expect(contextual.map(({ scopes }) => scopes)).toEqual(
        expect.arrayContaining(distinctScopes.map((scope) => [scope])),
      )

      for (const definition of contextual) {
        expect(definition.location).toEqual(base[0]?.location)
      }
    }

    expect(result.contextualFindings.components).toEqual(result.findings.components)
    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)
  })
})

describe('Angular contextual inheritance relationships', () => {
  it.each([
    {
      scope: 'established',
      imports: '[]',
      children: '',
      identity: 'native',
      relationship: 'established',
    },
    {
      scope: 'unresolved',
      imports: '[Wrapper]',
      children: '<app-wrapper><span>Projected child</span></app-wrapper>',
      identity: 'unknown',
      relationship: 'uncertain',
    },
  ] as const)(
    'preserves inheritance relationships within an $scope compilation scope',
    async ({ imports, children, identity, relationship }) => {
      const name = 'angular-contextual-inheritance'
      const rootUri = `file:///tests/fixtures/projects/${name}/`
      const documentUri = `${rootUri}App.ts`

      const { analyzer } = createFixtureProjectAnalyzer({
        name,
        documents: [
          {
            uri: documentUri,
            languageId: 'typescript',
            content: `
            import { Component } from '@angular/core'

            @Component({
              selector: 'app-wrapper',
              standalone: true,
              template: '<section><ng-content></ng-content></section>',
            })
            export class Wrapper {}

            @Component({
              selector: 'app-root',
              standalone: true,
              imports: ${imports},
              template: '<article class="card"><p>Native child</p>${children}</article>',
              styleUrls: ['./style.css'],
            })
            export class App {}
          `,
          },
          {
            uri: `${rootUri}style.css`,
            languageId: 'css',
            content: '.card { color: navy; }',
          },
        ],
      })

      const update = await analyzer.analyze()

      if (update.kind !== 'updated') {
        throw new Error('Expected completed project analysis')
      }

      const project = update.result
      const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
      const associations = collectContextualStylesheets(project, contexts)
      const association = associations.find(({ context }) => context.documentUri === documentUri)

      if (!association) {
        throw new Error('Expected Angular markup context')
      }

      const targets = collectMarkupTargets(association.context)
      const native = targets.find(({ element }) => element.tagName === 'p')
      const projected = targets.find(({ element }) => element.tagName === 'span')

      if (!native) {
        throw new Error('Expected Angular markup target')
      }

      const nativeParent = native.path.at(-2)

      if (!nativeParent) {
        throw new Error('Expected authored parent element')
      }

      expect(nativeParent.tagName).toBe('article')
      expect(nativeParent.identity).toBe(identity)
      expect(native.element.identity).toBe(identity)
      expect(evaluateMarkupParent(nativeParent, native.element)).toBe(relationship)

      if (children === '') {
        expect(projected).toBeUndefined()
      } else {
        if (!projected) {
          throw new Error('Expected projected Angular markup target')
        }

        const componentParent = projected.path.at(-2)

        if (!componentParent) {
          throw new Error('Expected authored component parent')
        }

        expect(componentParent.tagName).toBe('app-wrapper')
        expect(componentParent.identity).toBe('unknown')
        expect(evaluateMarkupParent(componentParent, projected.element)).toBe('uncertain')
      }

      for (const target of projected === undefined ? [native] : [native, projected]) {
        const steps = traceContextualColorInheritance(
          target,
          association,
          project.componentStyleBoundaries,
          project,
        )

        expect(steps).toHaveLength(1)
        expect(steps[0]?.target).toBe(target)
        expect(steps[0]?.kind).toBe('unresolved')
        expect(steps[0]?.ranking.orderEstablished).toBe(false)
        expect(steps[0]?.ranking.status).toBe('uncertain')
        expect(steps[0]?.ranking.leading).toBeUndefined()
      }
    },
  )
})
