import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import {
  createComponentLookup,
  findComponentClassRelationships,
  findComponentConsumption,
  findComponentCustomPropertyDependencies,
  findComponentResources,
  findComponentStylingFindings,
  findPotentialComponentStyleOverrides,
  resolveComponentOwner,
  type ProjectAnalyzer,
} from '../../packages/core/src/index.js'
import {
  createFixtureProjectAnalyzer,
  svelteFixture,
  vueFixture,
} from './helpers/fixture-project.js'

const rootUri = 'file:///tests/fixtures/projects/component-relationships/'

const frameworks: readonly {
  name: string
  document: SourceDocument
  associatedStyles: boolean
  referenceName: string
}[] = [
  {
    name: 'React',
    document: {
      uri: `${rootUri}Card.tsx`,
      languageId: 'typescriptreact',
      content: `
        import './theme.css'

        export function Card() {
          return <article className="card surface"><StatusBadge /></article>
        }
      `,
    },
    associatedStyles: false,
    referenceName: 'StatusBadge',
  },
  {
    name: 'Angular',
    document: {
      uri: `${rootUri}Card.ts`,
      languageId: 'typescript',
      content: `
        import { Component } from '@angular/core'

        @Component({
          template: '<article class="card surface"><app-status-badge /></article>',
          styles: ['.card { color: red; }'],
        })
        class CardComponent {}
      `,
    },
    associatedStyles: true,
    referenceName: 'app-status-badge',
  },
  {
    name: 'Vue',
    document: {
      uri: `${rootUri}Card.vue`,
      languageId: 'vue',
      content: `
        <template>
          <article class="card surface"><StatusBadge /></article>
        </template>

        <style scoped>
          .card { color: red; }
        </style>
      `,
    },
    associatedStyles: true,
    referenceName: 'StatusBadge',
  },
  {
    name: 'Svelte',
    document: {
      uri: `${rootUri}Card.svelte`,
      languageId: 'svelte',
      content: `
        <article class="card surface"><StatusBadge /></article>

        <style>
          .card { color: red; }
        </style>
      `,
    },
    associatedStyles: true,
    referenceName: 'StatusBadge',
  },
]

const theme: SourceDocument = {
  uri: `${rootUri}theme.css`,
  languageId: 'css',
  content: '.card { color: blue; } .surface { padding: 1rem; }',
}

async function analyze(analyzer: ProjectAnalyzer) {
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

function requireComponent(result: Awaited<ReturnType<typeof analyze>>) {
  const component = result.findings.components.declarations[0]

  if (!component) {
    throw new Error('Expected a component declaration')
  }

  return component
}

describe.each(frameworks)(
  '$name component relationships',
  ({ document, associatedStyles, referenceName }) => {
    function createProject() {
      return createFixtureProjectAnalyzer({
        name: 'component-relationships',
        documents: [document, theme],
      })
    }

    it('resolves component identity from authored consumption evidence', async () => {
      const { analyzer } = createProject()
      const result = await analyze(analyzer)

      expect(result.status).toBe('complete')
      expect(result.findings.components.declarations).toHaveLength(1)

      const component = requireComponent(result)
      const lookup = createComponentLookup(result.findings.components.declarations)

      const consumption = findComponentConsumption(result.findings, component.location)

      expect(consumption.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'static', name: 'surface' },
      ])

      for (const reference of consumption.classReferences) {
        expect(resolveComponentOwner(lookup, reference.component)).toEqual(component)

        expect(reference.location.uri).toBe(document.uri)
      }
    })

    it('preserves authored component references without resolving their targets', async () => {
      const { analyzer } = createProject()
      const result = await analyze(analyzer)
      const component = requireComponent(result)
      const lookup = createComponentLookup(result.findings.components.declarations)
      const consumption = findComponentConsumption(result.findings, component.location)

      expect(result.status).toBe('complete')
      expect(result.findings.components.declarations).toHaveLength(1)
      expect(result.findings.components.references).toHaveLength(1)
      expect(consumption.componentReferences).toEqual(result.findings.components.references)
      expect(result.contextualFindings.components).toEqual(result.findings.components)

      const reference = consumption.componentReferences[0]

      if (!reference) {
        throw new Error('Expected an authored component reference')
      }

      expect(reference.name).toBe(referenceName)
      expect(reference.component).toEqual(component.location)
      expect(reference.evidence.kind).toBe('source')
      expect(resolveComponentOwner(lookup, reference.component)).toEqual(component)

      expect(reference.location.uri).toBe(document.uri)
      expect(reference.nameLocation.uri).toBe(document.uri)

      expect(
        document.content.slice(
          reference.nameLocation.range.start.offset,
          reference.nameLocation.range.end.offset,
        ),
      ).toBe(referenceName)

      expect(
        document.content.slice(
          reference.location.range.start.offset,
          reference.location.range.end.offset,
        ),
      ).toBe(`<${referenceName} />`)
    })

    it('preserves explicit styling associations without inferring ownership', async () => {
      const { analyzer } = createProject()
      const result = await analyze(analyzer)
      const component = requireComponent(result)

      const resources = findComponentResources(result, component.location)

      const styling = findComponentStylingFindings(result, component.location)

      expect(resources.embeddedStyles).toHaveLength(associatedStyles ? 1 : 0)

      expect(styling.classDefinitions.map(({ name }) => name)).toEqual(
        associatedStyles ? ['card'] : [],
      )

      for (const definition of styling.classDefinitions) {
        expect(definition.location.uri).toBe(document.uri)
        expect(definition.scopes).toEqual([{ kind: 'component', owner: component.location }])
      }
    })

    it('relates global and associated class definitions conservatively', async () => {
      const { analyzer } = createProject()
      const result = await analyze(analyzer)
      const component = requireComponent(result)

      const relationships = findComponentClassRelationships(result, component.location)

      const globalRelationships = relationships.filter(
        ({ definition }) => definition.location.uri === theme.uri,
      )

      expect(globalRelationships.map(({ definition }) => definition.name).sort()).toEqual([
        'card',
        'surface',
      ])

      for (const relationship of globalRelationships) {
        expect(relationship.compatibility).toBe('potential')
        expect(relationship.evidence.kind).toBe('inferred')
      }

      const localRelationships = relationships.filter(
        ({ definition }) => definition.location.uri === document.uri,
      )

      expect(localRelationships).toHaveLength(associatedStyles ? 1 : 0)

      for (const relationship of localRelationships) {
        expect(relationship.compatibility).toBe('potential')
        expect(relationship.reference.component).toEqual(component.location)
      }
    })

    it('refreshes consumption and relationships after component changes', async () => {
      const { analyzer, provider } = createProject()
      const initial = await analyze(analyzer)
      const originalComponent = requireComponent(initial)

      provider.register({
        ...document,
        content: document.content
          .replace('className="card surface"', 'className="replacement"')
          .replace('class="card surface"', 'class="replacement"'),
      })

      provider.register({
        ...theme,
        content: '.replacement { color: green; }',
      })

      const updated = await analyze(analyzer)
      const component = requireComponent(updated)

      expect(
        findComponentConsumption(updated.findings, component.location).classReferences,
      ).toMatchObject([{ kind: 'static', name: 'replacement' }])

      expect(
        findComponentClassRelationships(updated, component.location).map(
          ({ definition }) => definition.name,
        ),
      ).toEqual(['replacement'])

      expect(
        findComponentConsumption(initial.findings, originalComponent.location).classReferences,
      ).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'static', name: 'surface' },
      ])
    })
  },
)

describe('Shared component stylesheet relationships', () => {
  const document: SourceDocument = {
    uri: `${rootUri}Components.ts`,
    languageId: 'typescript',
    content: `
      import { Component } from '@angular/core'

      @Component({
        template: '<article class="card"></article>',
        styleUrl: './shared.css',
      })
      class CardComponent {}

      @Component({
        template: '<aside class="card"></aside>',
        styleUrl: './shared.css',
      })
      class BadgeComponent {}
    `,
  }

  const shared: SourceDocument = {
    uri: `${rootUri}shared.css`,
    languageId: 'css',
    content: '.card { color: red; }',
  }

  function createProject() {
    return createFixtureProjectAnalyzer({
      name: 'component-relationships',
      documents: [document, shared],
    })
  }

  it('preserves independent component identities in the same document', async () => {
    const { analyzer } = createProject()
    const result = await analyze(analyzer)
    const declarations = result.findings.components.declarations

    expect(declarations.map(({ name }) => name)).toEqual(['CardComponent', 'BadgeComponent'])

    const lookup = createComponentLookup(declarations)

    expect(lookup.size).toBe(2)

    for (const component of declarations) {
      const consumption = findComponentConsumption(result.findings, component.location)

      expect(consumption.classReferences).toHaveLength(1)
      expect(consumption.classReferences[0]?.component).toEqual(component.location)
    }
  })

  it('preserves shared source identity with distinct contextual scopes', async () => {
    const { analyzer } = createProject()
    const result = await analyze(analyzer)
    const [card, badge] = result.findings.components.declarations

    if (!card || !badge) {
      throw new Error('Expected both component declarations')
    }

    const cardResources = findComponentResources(result, card.location)
    const badgeResources = findComponentResources(result, badge.location)

    expect(cardResources.externalStyles).toHaveLength(1)
    expect(badgeResources.externalStyles).toHaveLength(1)

    const cardStyling = findComponentStylingFindings(result, card.location)
    const badgeStyling = findComponentStylingFindings(result, badge.location)

    expect(cardStyling.classDefinitions).toHaveLength(1)
    expect(badgeStyling.classDefinitions).toHaveLength(1)

    const cardDefinition = cardStyling.classDefinitions[0]
    const badgeDefinition = badgeStyling.classDefinitions[0]

    if (!cardDefinition || !badgeDefinition) {
      throw new Error('Expected both contextual class definitions')
    }

    expect(cardDefinition.location).toEqual(badgeDefinition.location)
    expect(cardDefinition.location.uri).toBe(shared.uri)

    expect(cardDefinition.scopes).toEqual([{ kind: 'component', owner: card.location }])

    expect(badgeDefinition.scopes).toEqual([{ kind: 'component', owner: badge.location }])
  })

  it('distinguishes matching names from contextual scope compatibility', async () => {
    const { analyzer } = createProject()
    const result = await analyze(analyzer)
    const [card, badge] = result.findings.components.declarations

    if (!card || !badge) {
      throw new Error('Expected both component declarations')
    }

    const relationships = findComponentClassRelationships(result, card.location)

    expect(relationships).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          definition: expect.objectContaining({
            scopes: [{ kind: 'component', owner: card.location }],
          }),
          compatibility: 'potential',
        }),
        expect.objectContaining({
          definition: expect.objectContaining({
            scopes: [{ kind: 'component', owner: badge.location }],
          }),
          compatibility: 'restricted',
        }),
      ]),
    )
  })

  it('refreshes all contextual interpretations when shared styles change', async () => {
    const { analyzer, provider } = createProject()
    const initial = await analyze(analyzer)

    provider.register({
      ...shared,
      content: '.replacement { color: green; }',
    })

    const updated = await analyze(analyzer)

    for (const component of updated.findings.components.declarations) {
      expect(
        findComponentStylingFindings(updated, component.location).classDefinitions.map(
          ({ name }) => name,
        ),
      ).toEqual(['replacement'])

      expect(findComponentClassRelationships(updated, component.location)).toEqual([])
    }

    for (const component of initial.findings.components.declarations) {
      expect(
        findComponentStylingFindings(initial, component.location).classDefinitions.map(
          ({ name }) => name,
        ),
      ).toEqual(['card'])
    }
  })
})

describe('Component and resource removal', () => {
  const framework = frameworks.find(({ name }) => name === 'Angular')

  if (!framework) {
    throw new Error('Expected the Angular framework fixture')
  }

  const document = framework.document

  function createProject() {
    return createFixtureProjectAnalyzer({
      name: 'component-relationships',
      documents: [document, theme],
    })
  }

  it('removes component associations when the component document is removed', async () => {
    const { analyzer, provider } = createProject()
    const initial = await analyze(analyzer)
    const component = requireComponent(initial)

    expect(provider.remove(document.uri)).toBe(true)

    const updated = await analyze(analyzer)

    expect(updated.findings.components.declarations).toEqual([])
    expect(updated.componentStyleBoundaries).toEqual([])

    expect(findComponentResources(updated, component.location)).toEqual({
      embeddedStyles: [],
      externalStyles: [],
      importedStyles: [],
      externalTemplates: [],
    })

    expect(findComponentClassRelationships(updated, component.location)).toEqual([])

    expect(findComponentConsumption(updated.findings, component.location).classReferences).toEqual(
      [],
    )

    expect(findComponentResources(initial, component.location).embeddedStyles).toHaveLength(1)
  })

  it('removes relationships to deleted global stylesheets', async () => {
    const { analyzer, provider } = createProject()

    await analyze(analyzer)

    expect(provider.remove(theme.uri)).toBe(true)

    const updated = await analyze(analyzer)
    const component = requireComponent(updated)

    const relationships = findComponentClassRelationships(updated, component.location)

    expect(relationships).toHaveLength(1)
    expect(relationships[0]?.definition.location.uri).toBe(document.uri)

    expect(findPotentialComponentStyleOverrides(updated, component.location)).toEqual([])
  })

  it('retains unresolved resource evidence after external stylesheet removal', async () => {
    const externalDocument: SourceDocument = {
      ...document,
      content: document.content.replace(
        "styles: ['.card { color: red; }']",
        "styleUrl: './theme.css'",
      ),
    }

    const { analyzer, provider } = createFixtureProjectAnalyzer({
      name: 'component-relationships',
      documents: [externalDocument, theme],
    })

    const initial = await analyze(analyzer)
    const original = requireComponent(initial)

    expect(findComponentResources(initial, original.location).externalStyles).toHaveLength(1)

    expect(provider.remove(theme.uri)).toBe(true)

    const updated = await analyze(analyzer)
    const component = requireComponent(updated)

    expect(findComponentResources(updated, component.location).externalStyles).toEqual([])

    expect(updated.resourceRelationships).toMatchObject([
      {
        resource: {
          kind: 'external-style',
          reference: { component: component.location },
        },
        target: { kind: 'missing' },
      },
    ])

    expect(findComponentStylingFindings(updated, component.location).classDefinitions).toEqual([])
  })
})

describe('Project component boundary relationships', () => {
  it.each([
    {
      name: 'Vue',
      fixture: vueFixture,
      kinds: ['deep', 'global', 'slotted'],
    },
    {
      name: 'Svelte',
      fixture: svelteFixture,
      kinds: ['global', 'global'],
    },
  ])('collects $name boundary evidence through project analysis', async ({ fixture, kinds }) => {
    const { analyzer } = createFixtureProjectAnalyzer(fixture)
    const result = await analyze(analyzer)

    const boundaries = result.componentStyleBoundaries.flatMap(
      ({ findings }) => findings.boundaries,
    )

    expect(boundaries.map(({ kind }) => kind)).toEqual(kinds)

    for (const boundary of boundaries) {
      expect(boundary.evidence.kind).toBe('inferred')

      expect(
        resolveComponentOwner(
          createComponentLookup(result.findings.components.declarations),
          boundary.owner,
        ),
      ).toBeDefined()

      expect(boundary.location.uri).toBe(boundary.owner.uri)
    }

    const relationships = result.findings.components.declarations.flatMap(({ location }) =>
      findComponentClassRelationships(result, location),
    )

    const crossComponent = relationships.filter(({ boundaries, reference }) =>
      boundaries.some(({ owner }) => owner.uri !== reference.component?.uri),
    )

    expect(crossComponent.length).toBeGreaterThan(0)

    for (const relationship of crossComponent) {
      expect(relationship.compatibility).toBe('potential')
      expect(relationship.evidence.kind).toBe('inferred')
    }
  })
})

describe('Component styling dependency integration', () => {
  const document: SourceDocument = {
    uri: `${rootUri}Dependencies.vue`,
    languageId: 'vue',
    content: `
      <template>
        <article class="card"></article>
      </template>

      <style scoped>
        .card {
          --local-color: red;
          color: var(--theme-color);
        }
      </style>
    `,
  }

  const stylesheet: SourceDocument = {
    uri: `${rootUri}dependencies.css`,
    languageId: 'css',
    content: `
      :root { --theme-color: blue; }

      .card {
        color: green;
        background-color: var(--local-color);
      }
    `,
  }

  function createProject() {
    return createFixtureProjectAnalyzer({
      name: 'component-relationships',
      documents: [document, stylesheet],
    })
  }

  it('discovers incoming and outgoing custom property dependencies', async () => {
    const { analyzer } = createProject()
    const result = await analyze(analyzer)
    const component = requireComponent(result)

    const dependencies = findComponentCustomPropertyDependencies(result, component.location)

    expect(dependencies).toHaveLength(2)

    expect(dependencies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          definition: expect.objectContaining({
            name: '--theme-color',
            location: expect.objectContaining({ uri: stylesheet.uri }),
          }),
          reference: expect.objectContaining({
            name: '--theme-color',
            location: expect.objectContaining({ uri: document.uri }),
          }),
        }),
        expect.objectContaining({
          definition: expect.objectContaining({
            name: '--local-color',
            location: expect.objectContaining({ uri: document.uri }),
          }),
          reference: expect.objectContaining({
            name: '--local-color',
            location: expect.objectContaining({ uri: stylesheet.uri }),
          }),
        }),
      ]),
    )

    expect(dependencies.every(({ evidence }) => evidence.kind === 'inferred')).toBe(true)
  })

  it('discovers potential external overrides without declaring cascade winners', async () => {
    const { analyzer } = createProject()
    const result = await analyze(analyzer)
    const component = requireComponent(result)

    const overrides = findPotentialComponentStyleOverrides(result, component.location)

    expect(overrides).toHaveLength(1)

    expect(overrides[0]).toMatchObject({
      component: component.location,
      compatibility: 'potential',
      associated: {
        declaration: {
          property: 'color',
          value: 'var(--theme-color)',
          location: { uri: document.uri },
        },
      },
      external: {
        declaration: {
          property: 'color',
          value: 'green',
          location: { uri: stylesheet.uri },
        },
      },
      conflict: {
        overlappingProperties: ['color'],
        evidence: { kind: 'inferred' },
      },
    })
  })

  it('refreshes dependencies and overrides after resource removal', async () => {
    const { analyzer, provider } = createProject()

    await analyze(analyzer)

    expect(provider.remove(stylesheet.uri)).toBe(true)

    const updated = await analyze(analyzer)
    const component = requireComponent(updated)

    expect(findComponentCustomPropertyDependencies(updated, component.location)).toEqual([])

    expect(findPotentialComponentStyleOverrides(updated, component.location)).toEqual([])
  })
})

describe('Standalone HTML and CSS compatibility', () => {
  it('preserves ordinary styling relationships without inventing component ownership', async () => {
    const { analyzer } = createFixtureProjectAnalyzer({
      name: 'component-relationships',
      documents: [
        {
          uri: `${rootUri}index.html`,
          languageId: 'html',
          content: `<!doctype html>
            <html lang="en">
              <head>
                <title>Component relationships</title>
              </head>
              <body>
                <article class="card"></article>
              </body>
            </html>`,
        },
        theme,
      ],
    })

    const result = await analyze(analyzer)

    expect(result.status, JSON.stringify(result.diagnostics, null, 2)).toBe('complete')
    expect(result.findings.components.declarations).toEqual([])
    expect(result.componentStyleBoundaries).toEqual([])

    expect(result.findings.classes.relationships).toMatchObject([
      {
        definition: { name: 'card' },
        reference: { name: 'card', kind: 'static' },
      },
    ])

    expect(result.findings.classes.references[0]?.component).toBeUndefined()
  })
})
