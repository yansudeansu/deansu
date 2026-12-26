import { describe, expect, it } from 'vitest'
import { createCssAdapter } from '../../packages/adapter-css/src/index.js'
import {
  analyzeVueStyleBoundaries,
  vueSelectorArgumentPseudos,
} from '../../packages/adapter-vue/src/index.js'
import type {
  ClassDefinition,
  SourceDocument,
  StyleRule,
} from '../../packages/contracts/src/index.js'
import {
  createClassIndex,
  createEmbeddedSourceLocationMapper,
  findPotentialBoundaryRelationships,
} from '../../packages/core/src/index.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { analyzeFixtureProject, vueFixture } from './helpers/fixture-project.js'

const stylingAdapter = createCssAdapter({
  selectorArgumentPseudos: vueSelectorArgumentPseudos,
})

async function analyzeBoundaries() {
  const index = await analyzeFixtureProject(vueFixture)
  const app = index.list().find(({ document }) => document.uri.endsWith('/App.vue'))

  if (app?.kind !== 'framework') {
    throw new Error('Expected the root Vue component analysis')
  }

  const block = app.result.styleBlocks[0]

  if (!block || block.languageId !== 'css') {
    throw new Error('Expected an embedded CSS stylesheet')
  }

  const fragment: SourceDocument = {
    uri: `${app.document.uri}.embedded.css`,
    languageId: block.languageId,
    content: readFixtureLocation(vueFixture, block.location),
  }

  const result = await stylingAdapter.analyze(fragment)

  if (result.status === 'failed') {
    throw new Error('Embedded CSS analysis failed')
  }

  const map = createEmbeddedSourceLocationMapper(app.document, fragment, block.location)

  const rules: readonly StyleRule[] = result.rules.map((rule) => ({
    ...rule,
    location: map(rule.location),
    scopes: block.scopes,
    selectors: rule.selectors.map((selector) => ({
      ...selector,
      location: map(selector.location),
      ...(selector.pseudos !== undefined
        ? {
            pseudos: selector.pseudos.map((pseudo) => ({
              ...pseudo,
              location: map(pseudo.location),
              ...(pseudo.argument
                ? {
                    argument: {
                      ...pseudo.argument,
                      location: map(pseudo.argument.location),
                    },
                  }
                : {}),
            })),
          }
        : {}),
      ...(selector.attributes !== undefined
        ? {
            attributes: selector.attributes.map((attribute) => ({
              ...attribute,
              location: map(attribute.location),
            })),
          }
        : {}),
    })),
  }))

  const definitions: readonly ClassDefinition[] = result.classDefinitions.map((definition) => ({
    ...definition,
    location: map(definition.location),
    selectorLocation: map(definition.selectorLocation),
    scopes: block.scopes,
  }))

  const findings = analyzeVueStyleBoundaries(rules, block.scopes)
  const classes = createClassIndex()

  for (const analysis of index.list()) {
    classes.register({
      documentUri: analysis.document.uri,
      classDefinitions:
        analysis.document.uri === app.document.uri
          ? definitions
          : analysis.kind === 'styling'
            ? analysis.result.classDefinitions
            : [],
      classReferences: analysis.kind === 'framework' ? analysis.result.classReferences : [],
    })
  }

  return {
    findings,
    definitions,
    classes,
    relationships: findPotentialBoundaryRelationships(classes, findings.boundaries),
  }
}

describe('Vue scoped style integration', () => {
  it('discovers authored Vue styling boundaries', async () => {
    const { findings } = await analyzeBoundaries()

    expect(findings.boundaries.map(({ kind }) => kind)).toEqual(['deep', 'global', 'slotted'])

    expect(findings.boundaries.map(({ framework }) => framework)).toEqual(['vue', 'vue', 'vue'])

    expect(findings.boundaries.map(({ evidence }) => evidence.kind)).toEqual([
      'inferred',
      'inferred',
      'inferred',
    ])
  })

  it('preserves original selector and argument locations', async () => {
    const { findings } = await analyzeBoundaries()

    expect(
      findings.boundaries.map(({ selectorLocation }) =>
        readFixtureLocation(vueFixture, selectorLocation),
      ),
    ).toEqual(['.dashboard :deep(.card-title)', ':global(.surface)', ':slotted(.badge)'])

    expect(
      findings.boundaries.map(({ location }) => readFixtureLocation(vueFixture, location)),
    ).toEqual([':deep(.card-title)', ':global(.surface)', ':slotted(.badge)'])

    expect(
      findings.boundaries.map(({ argumentLocation }) => {
        if (!argumentLocation) {
          throw new Error('Expected a boundary argument location')
        }

        return readFixtureLocation(vueFixture, argumentLocation)
      }),
    ).toEqual(['.card-title', '.surface', '.badge'])
  })

  it('preserves component ownership across embedded analysis', async () => {
    const { findings, definitions } = await analyzeBoundaries()
    const app = vueFixture.documents.find(({ uri }) => uri.endsWith('/App.vue'))

    expect(app).toBeDefined()

    for (const boundary of findings.boundaries) {
      expect(boundary.owner.uri).toBe(app?.uri)
      expect(readFixtureLocation(vueFixture, boundary.owner)).toBe(app?.content)
    }

    for (const definition of definitions) {
      expect(definition.scopes).toEqual([
        {
          kind: 'component',
          owner: findings.boundaries[0]?.owner,
        },
      ])

      expect(definition.location.uri).toBe(app?.uri)
    }
  })

  it('discovers class definitions inside Vue selector arguments', async () => {
    const { definitions } = await analyzeBoundaries()

    expect(definitions.map(({ name }) => name)).toEqual([
      'dashboard',
      'dashboard-title',
      'dashboard',
      'card-title',
      'surface',
      'badge',
    ])

    expect(definitions.map(({ location }) => readFixtureLocation(vueFixture, location))).toEqual([
      '.dashboard',
      '.dashboard-title',
      '.dashboard',
      '.card-title',
      '.surface',
      '.badge',
    ])
  })

  it('recognizes scope attribute candidates with original locations', async () => {
    const { findings } = await analyzeBoundaries()

    expect(findings.scopeAttributes).toMatchObject([
      {
        kind: 'component',
        name: 'data-v-example',
        framework: 'vue',
        evidence: { kind: 'inferred' },
      },
      {
        kind: 'slot',
        name: 'data-v-example-s',
        framework: 'vue',
        evidence: { kind: 'inferred' },
      },
    ])

    expect(
      findings.scopeAttributes.map(({ location }) => readFixtureLocation(vueFixture, location)),
    ).toEqual(['[data-v-example]', '[data-v-example-s]'])
  })

  it('identifies potential cross-component styling relationships', async () => {
    const { relationships } = await analyzeBoundaries()

    expect(
      relationships.map(({ boundary, reference, evidence }) => ({
        kind: boundary.kind,
        name: reference.name,
        owner: reference.component?.uri.split('/').at(-1),
        evidence: evidence.kind,
      })),
    ).toEqual([
      {
        kind: 'deep',
        name: 'card-title',
        owner: 'StatusCard.vue',
        evidence: 'inferred',
      },
      {
        kind: 'global',
        name: 'surface',
        owner: 'StatusCard.vue',
        evidence: 'inferred',
      },
      {
        kind: 'slotted',
        name: 'badge',
        owner: 'StatusBadge.vue',
        evidence: 'inferred',
      },
    ])

    for (const relationship of relationships) {
      expect(readFixtureLocation(vueFixture, relationship.definition.location)).toBe(
        `.${relationship.definition.name}`,
      )

      expect(readFixtureLocation(vueFixture, relationship.reference.location)).toBe(
        relationship.definition.name,
      )
    }
  })

  it('preserves ordinary class relationships alongside boundary findings', async () => {
    const { classes, relationships } = await analyzeBoundaries()
    const references = classes.findReferences('dashboard')

    expect(references).toHaveLength(1)

    const reference = references[0]

    if (!reference) {
      throw new Error('Expected a dashboard class reference')
    }

    expect(classes.findRelationshipsForReference(reference)).toHaveLength(2)

    expect(relationships.some(({ definition }) => definition.name === 'dashboard')).toBe(false)
  })
})
