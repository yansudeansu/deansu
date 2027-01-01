import { describe, expect, it } from 'vitest'
import { createCssAdapter } from '../../packages/adapter-css/src/index.js'
import {
  analyzeVueStyleBoundaries,
  vueSelectorArgumentPseudos,
} from '../../packages/adapter-vue/src/index.js'
import type { SourceDocument } from '../../packages/contracts/src/index.js'
import {
  createClassIndex,
  findPotentialBoundaryRelationships,
} from '../../packages/core/src/index.js'
import { projectEmbeddedStylingResult } from '../../packages/core/src/embedded-style-projection.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { evaluateContextualRuleApplicability } from '../../packages/core/src/contextual-applicability.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import {
  analyzeFixtureProject,
  createFixtureProjectAnalyzer,
  vueFixture,
} from './helpers/fixture-project.js'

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

  const projected = projectEmbeddedStylingResult(app.document, fragment, block, result)
  const rules = projected.rules
  const definitions = projected.classDefinitions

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

describe('Vue nested boundary safeguards', () => {
  it.each([
    { selector: ':deep(.card)', boundary: 'deep' },
    { selector: ':global(.card)', boundary: 'global' },
    { selector: ':slotted(.card)', boundary: 'slotted' },
  ])(
    'preserves inherited declaration boundary applicability for $selector',
    async ({ selector, boundary }) => {
      const componentUri = 'file:///tests/fixtures/projects/vue-inherited-boundaries/App.vue'

      const { analyzer } = createFixtureProjectAnalyzer({
        name: 'vue-inherited-boundaries',
        documents: [
          {
            uri: componentUri,
            languageId: 'vue',
            content: `
<template>
  <div class="card"><span class="label">Status</span></div>
</template>

<style scoped>
  ${selector} {
    .label { padding: 1rem; }
    color: red;
  }
</style>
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
        throw new Error('Expected Vue contextual stylesheet association')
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
      expect(applicability[0]?.scope.compatibility).toBe('uncertain')
      expect(applicability[0]?.scope.boundaries).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            framework: 'vue',
            kind: boundary,
            selectorLocation: rule.selectors[0]?.location,
          }),
        ]),
      )
    },
  )

  it.each([':deep(.card)', ':global(.card)', ':slotted(.card)'])(
    'preserves unsupported enclosing boundary applicability for %s',
    async (selector) => {
      const componentUri = 'file:///tests/fixtures/projects/vue-nested-boundaries/App.vue'

      const { analyzer } = createFixtureProjectAnalyzer({
        name: 'vue-nested-boundaries',
        documents: [
          {
            uri: componentUri,
            languageId: 'vue',
            content: `
<template>
  <div class="card"><span class="label">Status</span></div>
</template>

<style scoped>
  ${selector} {
    .label { color: red; }
  }
</style>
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
        throw new Error('Expected Vue contextual stylesheet association')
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
})
