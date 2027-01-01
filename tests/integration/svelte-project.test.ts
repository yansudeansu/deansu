import { describe, expect, it } from 'vitest'
import { traceContextualColorInheritance } from '../../packages/core/src/contextual-color-inheritance.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { evaluateMarkupParent } from '../../packages/core/src/markup-relationships.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer, svelteFixture } from './helpers/fixture-project.js'

async function analyzeProject() {
  const { analyzer } = createFixtureProjectAnalyzer(svelteFixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Svelte project orchestration', () => {
  it('analyzes supported project documents and embedded styles', async () => {
    const result = await analyzeProject()

    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents).toHaveLength(4)
    expect(result.documents.map(({ adapterId }) => adapterId)).toEqual([
      'svelte',
      'svelte',
      'css',
      'css',
    ])

    expect(result.embeddedStyles).toHaveLength(2)
    expect(result.externalStyles).toEqual([])
    expect(result.externalTemplates).toEqual([])

    expect(result.diagnostics.every(({ severity }) => severity !== 'error')).toBe(true)
  })

  it('retains explicit diagnostics for unresolved framework selector specificity', async () => {
    const result = await analyzeProject()

    expect(result.status).toBe('partial')
    expect(result.diagnostics.length).toBeGreaterThan(0)

    expect(result.diagnostics.every(({ code }) => code === 'css-unsupported-specificity')).toBe(
      true,
    )

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic.location?.uri).toMatch(/\/App\.svelte$/)
    }
  })

  it('preserves component declarations and authored component references', async () => {
    const result = await analyzeProject()
    const { declarations, references } = result.findings.components

    expect(declarations).toHaveLength(2)

    for (const declaration of declarations) {
      const document = svelteFixture.documents.find(({ uri }) => uri === declaration.location.uri)

      expect(document).toBeDefined()
      expect(readFixtureLocation(svelteFixture, declaration.location)).toBe(document?.content)

      expect(declaration.evidence.kind).toBe('source')
    }

    expect(references).toMatchObject([
      {
        name: 'StatusCard',
        component: { uri: expect.stringMatching(/\/App\.svelte$/) },
        evidence: { kind: 'source' },
      },
    ])

    expect(
      references.map(({ nameLocation }) => readFixtureLocation(svelteFixture, nameLocation)),
    ).toEqual(['StatusCard'])
  })

  it('preserves class reference certainty and original source locations', async () => {
    const result = await analyzeProject()
    const references = result.findings.classes.references

    expect(references).toMatchObject([
      { kind: 'static', name: 'dashboard' },
      { kind: 'possible', name: 'active' },
      { kind: 'static', name: 'dashboard-title' },
      { kind: 'possible', name: 'ready' },
      { kind: 'possible', name: 'pending' },
      { kind: 'static', name: 'status-card' },
      { kind: 'static', name: 'surface' },
      { kind: 'possible', name: 'selected' },
      { kind: 'static', name: 'card-title' },
      { kind: 'unresolved', expression: 'additionalClasses' },
    ])

    for (const reference of references) {
      expect(reference.component?.uri).toBe(reference.location.uri)

      expect(readFixtureLocation(svelteFixture, reference.location)).toBe(
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      )
    }
  })

  it('projects embedded stylesheet findings into their original components', async () => {
    const result = await analyzeProject()

    for (const embedded of result.embeddedStyles) {
      const owner = embedded.block.component

      expect(owner).toBeDefined()
      expect(embedded.adapterId).toBe('css')
      expect(embedded.block.languageId).toBe('css')

      for (const rule of embedded.result.rules) {
        expect(rule.location.uri).toBe(owner?.uri)
        expect(rule.scopes).toEqual([{ kind: 'component', owner }])

        for (const selector of rule.selectors) {
          expect(readFixtureLocation(svelteFixture, selector.location)).toBe(selector.text)
        }
      }

      for (const definition of embedded.result.classDefinitions) {
        expect(definition.location.uri).toBe(owner?.uri)
        expect(definition.scopes).toEqual([{ kind: 'component', owner }])

        expect(readFixtureLocation(svelteFixture, definition.location)).toBe(`.${definition.name}`)
      }
    }
  })

  it('discovers class definitions inside functional global selectors', async () => {
    const result = await analyzeProject()

    const definitions = result.findings.classes.definitions.filter(({ location }) =>
      location.uri.endsWith('/App.svelte'),
    )

    expect(definitions.map(({ name }) => name)).toEqual([
      'dashboard',
      'dashboard-title',
      'dashboard',
      'card-title',
      'surface',
      'active',
    ])

    for (const definition of definitions) {
      expect(readFixtureLocation(svelteFixture, definition.location)).toBe(`.${definition.name}`)
    }
  })

  it('resolves direct and transitive stylesheet imports', async () => {
    const result = await analyzeProject()

    expect(result.importedStyles.map(({ targetUri }) => targetUri.split('/').at(-1))).toEqual([
      'shared.css',
      'tokens.css',
    ])

    expect(result.importedStyles.map(({ importChain }) => importChain.length)).toEqual([1, 2])

    expect(result.importedStyles.map(({ origin }) => origin.kind)).toEqual(['embedded', 'embedded'])

    expect(result.resourceRelationships.every(({ target }) => target.kind === 'resolved')).toBe(
      true,
    )
  })

  it('preserves component ownership across stylesheet import chains', async () => {
    const result = await analyzeProject()

    for (const imported of result.importedStyles) {
      expect(imported.result.status).toBe('complete')
      expect(imported.origin.importerUri).toMatch(/\/App\.svelte$/)

      for (const rule of imported.result.rules) {
        expect(rule.location.uri).toBe(imported.targetUri)

        expect(rule.scopes).toMatchObject([
          {
            kind: 'component',
            owner: { uri: imported.origin.importerUri },
          },
        ])

        for (const selector of rule.selectors) {
          expect(readFixtureLocation(svelteFixture, selector.location)).toBe(selector.text)
        }
      }
    }
  })
})

describe('Svelte project contextual findings', () => {
  it('preserves standalone and contextual stylesheet interpretations', async () => {
    const result = await analyzeProject()

    const sharedRules = result.contextualFindings.styleRules.filter(({ location }) =>
      location.uri.endsWith('/shared.css'),
    )

    expect(sharedRules).toHaveLength(4)

    expect(
      sharedRules.filter(({ scopes }) => scopes.some(({ kind }) => kind === 'global')),
    ).toHaveLength(2)

    expect(
      sharedRules.filter(({ scopes }) => scopes.some(({ kind }) => kind === 'component')),
    ).toHaveLength(2)
  })

  it('preserves discovery findings without duplicating component evidence', async () => {
    const result = await analyzeProject()

    expect(result.contextualFindings.components).toEqual(result.findings.components)

    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)

    expect(result.contextualFindings.embeddedStyleBlocks).toEqual(
      result.findings.embeddedStyleBlocks,
    )
  })

  it('preserves contextual imported class definitions and source locations', async () => {
    const result = await analyzeProject()

    const definitions = result.contextualFindings.classes.definitions.filter(
      ({ location, scopes }) =>
        location.uri.endsWith('/shared.css') && scopes.some(({ kind }) => kind === 'component'),
    )

    expect(definitions.map(({ name }) => name)).toEqual(['ready', 'pending'])

    for (const definition of definitions) {
      expect(readFixtureLocation(svelteFixture, definition.location)).toBe(`.${definition.name}`)

      expect(definition.scopes).toMatchObject([
        {
          kind: 'component',
          owner: { uri: expect.stringMatching(/\/App\.svelte$/) },
        },
      ])
    }
  })
})

describe('Svelte contextual inheritance relationships', () => {
  it('distinguishes native ancestry from component children', async () => {
    const name = 'svelte-contextual-inheritance'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.svelte`

    const { analyzer } = createFixtureProjectAnalyzer({
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'svelte',
          content: `
            <script>
              import Wrapper from './Wrapper.svelte'
            </script>

            <article class="card">
              <p>Native child</p>
              <Wrapper>
                <span>Component child</span>
              </Wrapper>
            </article>

            <style>
              .card { color: navy; }
            </style>
          `,
        },
        {
          uri: `${rootUri}Wrapper.svelte`,
          languageId: 'svelte',
          content: `
            <script>
              let { children } = $props()
            </script>

            <section>
              {@render children()}
            </section>
          `,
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
      throw new Error('Expected Svelte markup context')
    }

    const targets = collectMarkupTargets(association.context)
    const native = targets.find(({ element }) => element.tagName === 'p')
    const nested = targets.find(({ element }) => element.tagName === 'span')

    if (!native || !nested) {
      throw new Error('Expected Svelte markup targets')
    }

    const nativeParent = native.path.at(-2)
    const componentParent = nested.path.at(-2)

    if (!nativeParent || !componentParent) {
      throw new Error('Expected authored parent elements')
    }

    expect(nativeParent.tagName).toBe('article')
    expect(nativeParent.identity).toBe('native')
    expect(native.element.identity).toBe('native')
    expect(native.element.structuralEvidence?.parent).toBe('established')
    expect(evaluateMarkupParent(nativeParent, native.element)).toBe('established')

    expect(componentParent.tagName).toBe('Wrapper')
    expect(nested.element.structuralEvidence?.presence).toBe('unknown')
    expect(evaluateMarkupParent(componentParent, nested.element)).toBe('uncertain')

    for (const target of [native, nested]) {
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
  })
})
