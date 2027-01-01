import { describe, expect, it } from 'vitest'
import { traceContextualColorInheritance } from '../../packages/core/src/contextual-color-inheritance.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { evaluateMarkupParent } from '../../packages/core/src/markup-relationships.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer, vueProjectFixture } from './helpers/fixture-project.js'

async function analyzeProject() {
  const { analyzer } = createFixtureProjectAnalyzer(vueProjectFixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Vue project orchestration', () => {
  it('analyzes supported project documents and resources successfully', async () => {
    const result = await analyzeProject()

    expect(result.diagnostics).toEqual([])
    expect(result.status).toBe('complete')
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents).toHaveLength(5)
    expect(result.documents.map(({ adapterId }) => adapterId)).toEqual([
      'vue',
      'html',
      'css',
      'css',
      'css',
    ])
    expect(result.embeddedStyles).toHaveLength(1)
    expect(result.externalStyles).toHaveLength(1)
    expect(result.externalTemplates).toHaveLength(1)
    expect(result.importedStyles).toHaveLength(3)
  })

  it('interprets external templates using the owning framework', async () => {
    const result = await analyzeProject()
    const external = result.externalTemplates[0]

    expect(external).toMatchObject({
      adapterId: 'vue',
      result: {
        status: 'complete',
        elements: [
          {
            tagName: 'article',
            children: [
              { tagName: 'h2' },
              {
                tagName: 'status-badge',
                dynamicAttributes: [
                  {
                    kind: 'expression',
                    name: 'class',
                    expression: '{ active: available }',
                  },
                ],
              },
            ],
          },
        ],
        classReferences: [
          { kind: 'static', name: 'card' },
          { kind: 'static', name: 'surface' },
          { kind: 'static', name: 'card-title' },
          { kind: 'static', name: 'badge' },
          { kind: 'possible', name: 'active' },
        ],
      },
    })

    if (!external) {
      throw new Error('Expected external template analysis')
    }

    expect(external.importerUri).toMatch(/\/Card\.vue$/)
    expect(external.targetUri).toMatch(/\/templates\/card\.html$/)

    const owner = external.reference.component

    expect(owner).toBeDefined()
    expect(external.result.elements).toMatchObject([
      {
        component: owner,
        children: [{ component: owner }, { component: owner }],
      },
    ])

    for (const reference of external.result.classReferences) {
      expect(reference.location.uri).toBe(external.targetUri)
      expect(reference.component).toEqual(external.reference.component)
    }

    expect(
      external.result.classReferences.map(({ location }) =>
        readFixtureLocation(vueProjectFixture, location),
      ),
    ).toEqual(['card', 'surface', 'card-title', 'badge', 'active'])
  })

  it('preserves resolved resource relationships', async () => {
    const result = await analyzeProject()

    expect(result.resourceRelationships).toHaveLength(5)

    expect(result.resourceRelationships.map(({ resource }) => resource.kind)).toEqual([
      'external-template',
      'stylesheet-import',
      'external-style',
      'stylesheet-import',
      'stylesheet-import',
    ])

    expect(result.resourceRelationships.every(({ target }) => target.kind === 'resolved')).toBe(
      true,
    )
  })

  it('preserves independent occurrences of shared stylesheet dependencies', async () => {
    const result = await analyzeProject()

    expect(result.importedStyles.map(({ targetUri }) => targetUri.split('/').at(-1))).toEqual([
      'shared.css',
      'tokens.css',
      'tokens.css',
    ])

    expect(result.importedStyles.map(({ origin }) => origin.kind)).toEqual([
      'embedded',
      'embedded',
      'external',
    ])

    expect(result.importedStyles.map(({ importChain }) => importChain.length)).toEqual([1, 2, 1])

    for (const imported of result.importedStyles) {
      expect(imported.result.status).toBe('complete')

      for (const rule of imported.result.rules) {
        expect(rule.location.uri).toBe(imported.targetUri)
        expect(rule.scopes).toMatchObject([
          {
            kind: 'component',
            owner: { uri: imported.origin.importerUri },
          },
        ])
      }
    }
  })
})

describe('Vue project contextual findings', () => {
  it('preserves authored and contextual stylesheet interpretations', async () => {
    const result = await analyzeProject()

    expect(result.findings.styleRules).toHaveLength(4)
    expect(result.contextualFindings.styleRules).toHaveLength(7)

    expect(result.contextualFindings.styleRules).toEqual(
      expect.arrayContaining([...result.findings.styleRules]),
    )

    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)
  })

  it('preserves possible class findings from external templates in project aggregation', async () => {
    const result = await analyzeProject()
    const references = result.findings.classes.references.filter(
      (reference) => reference.kind === 'possible',
    )

    expect(references).toMatchObject([
      {
        kind: 'possible',
        name: 'active',
        component: { uri: expect.stringMatching(/\/Card\.vue$/) },
        location: { uri: expect.stringMatching(/\/templates\/card\.html$/) },
      },
    ])

    expect(
      references.map(({ location }) => readFixtureLocation(vueProjectFixture, location)),
    ).toEqual(['active'])

    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)
  })

  it('deduplicates equivalent interpretations across import chains', async () => {
    const result = await analyzeProject()

    const occurrences = result.importedStyles.filter(({ targetUri }) =>
      targetUri.endsWith('/tokens.css'),
    )

    expect(occurrences).toHaveLength(2)
    expect(occurrences.map(({ importChain }) => importChain.length)).toEqual([2, 1])

    const rules = result.contextualFindings.styleRules.filter(({ location }) =>
      location.uri.endsWith('/tokens.css'),
    )

    expect(rules).toHaveLength(2)

    expect(rules.map(({ scopes }) => scopes)).toMatchObject([
      [{ kind: 'global' }],
      [{ kind: 'component', owner: { uri: expect.stringMatching(/\/Card\.vue$/) } }],
    ])
  })

  it('preserves original locations for contextual class definitions', async () => {
    const result = await analyzeProject()

    const definitions = result.contextualFindings.classes.definitions.filter(({ scopes }) =>
      scopes.some(({ kind }) => kind === 'component'),
    )

    expect(definitions.map(({ name }) => name).sort()).toEqual([
      'card',
      'card',
      'card-title',
      'surface',
    ])

    for (const definition of definitions) {
      expect(readFixtureLocation(vueProjectFixture, definition.location)).toBe(
        `.${definition.name}`,
      )
    }
  })

  it('preserves contextual class relationships with external templates', async () => {
    const result = await analyzeProject()

    const relationships = result.contextualFindings.classes.relationships.filter(({ definition }) =>
      definition.scopes.some(({ kind }) => kind === 'component'),
    )

    expect(relationships).toHaveLength(4)

    for (const { definition, reference } of relationships) {
      expect(reference.location.uri).toMatch(/\/templates\/card\.html$/)
      expect(reference.component?.uri).toMatch(/\/Card\.vue$/)

      expect(readFixtureLocation(vueProjectFixture, reference.location)).toBe(definition.name)
    }
  })

  it('preserves contextual custom property definitions and references', async () => {
    const result = await analyzeProject()

    const definitions = result.contextualFindings.customProperties.definitions.filter(
      ({ context }) => context.scopes.some(({ kind }) => kind === 'component'),
    )

    const references = result.contextualFindings.customProperties.references.filter(({ context }) =>
      context.scopes.some(({ kind }) => kind === 'component'),
    )

    const names = ['--card-background', '--card-color', '--card-spacing']

    expect(definitions.map(({ name }) => name).sort()).toEqual(names)
    expect(references.map(({ name }) => name).sort()).toEqual(names)

    for (const finding of [...definitions, ...references]) {
      expect(readFixtureLocation(vueProjectFixture, finding.location)).toBe(finding.name)

      expect(finding.context.scopes).toMatchObject([
        {
          kind: 'component',
          owner: { uri: expect.stringMatching(/\/Card\.vue$/) },
        },
      ])
    }
  })

  it('retains contextual custom property dependency candidates', async () => {
    const result = await analyzeProject()

    expect(result.contextualFindings.customProperties.potentiallyUnresolvedReferences).toEqual([])

    expect(result.contextualFindings.customProperties.dependencies.length).toBeGreaterThan(
      result.findings.customProperties.dependencies.length,
    )
  })
})

describe('Vue contextual inheritance relationships', () => {
  it('distinguishes native ancestry from component slot content', async () => {
    const name = 'vue-contextual-inheritance'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.vue`

    const { analyzer } = createFixtureProjectAnalyzer({
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'vue',
          content: `
            <script setup>
              import Wrapper from './Wrapper.vue'
            </script>

            <template>
              <article class="card">
                <p>Native child</p>
                <Wrapper>
                  <span>Slot child</span>
                </Wrapper>
              </article>
            </template>

            <style scoped>
              .card { color: navy; }
            </style>
          `,
        },
        {
          uri: `${rootUri}Wrapper.vue`,
          languageId: 'vue',
          content: `
            <template>
              <section><slot /></section>
            </template>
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
      throw new Error('Expected Vue markup context')
    }

    const targets = collectMarkupTargets(association.context)
    const native = targets.find(({ element }) => element.tagName === 'p')
    const slotted = targets.find(({ element }) => element.tagName === 'span')

    if (!native || !slotted) {
      throw new Error('Expected Vue markup targets')
    }

    const nativeParent = native.path.at(-2)
    const componentParent = slotted.path.at(-2)

    if (!nativeParent || !componentParent) {
      throw new Error('Expected authored parent elements')
    }

    expect(nativeParent.tagName).toBe('article')
    expect(nativeParent.identity).toBe('native')
    expect(native.element.identity).toBe('native')
    expect(native.element.structuralEvidence?.parent).toBe('established')
    expect(evaluateMarkupParent(nativeParent, native.element)).toBe('established')

    expect(componentParent.tagName).toBe('Wrapper')
    expect(slotted.element.structuralEvidence?.presence).toBe('unknown')
    expect(evaluateMarkupParent(componentParent, slotted.element)).toBe('uncertain')

    for (const target of [native, slotted]) {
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
