import { describe, expect, it } from 'vitest'
import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { collectContextualInlineStyles } from '../../packages/core/src/contextual-inline-styles.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const name = 'vue-inline-style'
const root = `file:///tests/fixtures/projects/${name}/`
const uri = `${root}Card.vue`

async function analyzeDocuments(documents: readonly SourceDocument[]) {
  const { analyzer } = createFixtureProjectAnalyzer({ name, documents })
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

async function analyze(template: string) {
  return analyzeDocuments([
    {
      uri,
      languageId: 'vue',
      content: `<template>${template}</template>`,
    },
  ])
}

describe('Vue project inline style interpretation', () => {
  it('interprets authored static styling through the shared CSS adapter', async () => {
    const project = await analyze('<p style="color: red; margin: 8px"></p>')

    expect(project.inlineStyles).toHaveLength(1)
    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toMatchObject([
      { property: 'color', value: 'red' },
      { property: 'margin', value: '8px' },
    ])
  })

  it('projects decoded entity ranges into the authored document', async () => {
    const template = '<p style="color: &#114;ed"></p>'
    const content = `<template>${template}</template>`
    const project = await analyze(template)
    const declaration = project.inlineStyles?.[0]?.declarations[0]

    expect(declaration?.value).toBe('red')
    expect(declaration?.valueLocation?.uri).toBe(uri)
    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe('&#114;ed')
  })

  it('interprets style objects through shared declaration interpretation', async () => {
    const project = await analyze(`<div :style="{ marginTop: '8px' }" />`)

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: 'margin-top',
      value: '8px',
    })
  })

  it('projects literal bound styling through expression and attribute mappings', async () => {
    const template = String.raw`<p :style="'color: \x72&#101;d'"></p>`
    const content = `<template>${template}</template>`
    const project = await analyze(template)
    const declaration = project.inlineStyles?.[0]?.declarations[0]

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(declaration?.value).toBe('red')
    expect(declaration?.valueLocation?.uri).toBe(uri)
    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe(String.raw`\x72&#101;d`)
  })

  it('preserves importance in literal bound declaration lists', async () => {
    const project = await analyze(`<p :style="'color: red !important'"></p>`)

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: 'color',
      value: 'red ',
      important: true,
    })
  })

  it('does not apply automatic length unit conversion', async () => {
    const project = await analyze('<div :style="{ width: 120 }" />')

    expect(project.inlineStyles?.[0]?.status).not.toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
  })

  it('preserves declaration evidence alongside unresolved object members', async () => {
    const project = await analyze(`<div :style="{ color: 'red', width: size }" />`)

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations).toHaveLength(1)
  })

  it('attaches external template styling to the owning component', async () => {
    const templateUri = `${root}card.html`

    const project = await analyzeDocuments([
      {
        uri,
        languageId: 'vue',
        content: '<template src="./card.html"></template>',
      },
      {
        uri: templateUri,
        languageId: 'html',
        content: `<p :style="{ color: 'red' }"></p>`,
      },
    ])

    expect(project.externalTemplates).toHaveLength(1)

    const inline = project.externalTemplates[0]?.inlineStyles?.[0]

    expect(inline?.finding.component?.uri).toBe(uri)
    expect(inline?.finding.element.uri).toBe(templateUri)
    expect(inline?.declarations[0]).toMatchObject({
      property: 'color',
      value: 'red',
    })
  })

  it('preserves immutable declaration evidence', async () => {
    const project = await analyze('<p style="color: red"></p>')
    const inline = project.inlineStyles?.[0]

    expect(Object.isFrozen(inline)).toBe(true)
    expect(Object.isFrozen(inline?.declarations)).toBe(true)
    expect(Object.isFrozen(inline?.declarations[0]?.location.range)).toBe(true)
  })

  it('does not invent inline style evidence for ordinary attributes', async () => {
    const project = await analyze('<div class="card"></div>')

    expect(project.inlineStyles).toEqual([])
  })
})

describe('Vue contextual inline cascade evidence', () => {
  function contextual(
    project: Awaited<ReturnType<typeof analyze>>,
    property = 'color',
    documentUri = uri,
  ) {
    const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
    const associations = collectContextualStylesheets(project, contexts).filter(
      ({ context }) =>
        context.documentUri === documentUri &&
        context.kind === (documentUri === uri ? 'document' : 'external-template'),
    )

    return associations.flatMap((association) =>
      collectMarkupTargets(association.context)
        .filter(({ element }) => element.tagName === 'div')
        .map((target) => ({
          inlineStyles: collectContextualInlineStyles(project, target),
          ranking: rankContextualPropertyDeclarations(
            target,
            association,
            property,
            project.componentStyleBoundaries,
            project,
          ),
        })),
    )
  }

  it('retains supported style objects as contextual candidates', async () => {
    const project = await analyze(`<div :style="{ color: 'red' }" />`)
    const [result] = contextual(project)

    expect(result?.inlineStyles).toHaveLength(1)
    expect(result?.ranking.leading?.kind).toBe('inline')
    expect(result?.ranking.leading?.declaration.value).toBe('red')
    expect(result?.ranking.unresolvedInlineStyles).toEqual([])
  })

  it.each([
    '<div :style="styles" />',
    '<div v-bind="attributes" />',
    '<div :[attributeName]="value" />',
  ])('does not confirm unresolved styling contributions: %s', async (template) => {
    const project = await analyze(template)
    const [result] = contextual(project)

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('retains known candidates from incomplete style objects', async () => {
    const project = await analyze(`<div :style="{ color: 'red', width: size }" />`)
    const [result] = contextual(project)

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.uncertain[0]?.declaration.value).toBe('red')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('preserves possible display styling from v-show', async () => {
    const project = await analyze('<div v-show="visible" />')
    const [result] = contextual(project, 'display')

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('uses the owning external template interpretation', async () => {
    const templateUri = `${root}card.html`
    const project = await analyzeDocuments([
      {
        uri,
        languageId: 'vue',
        content: '<template src="./card.html"></template>',
      },
      {
        uri: templateUri,
        languageId: 'html',
        content: `<div :style="{ color: 'red' }"></div>`,
      },
    ])

    const [result] = contextual(project, 'color', templateUri)

    expect(result?.inlineStyles).toHaveLength(1)
    expect(result?.inlineStyles[0]?.analysis.finding.component?.uri).toBe(uri)
    expect(result?.inlineStyles[0]?.analysis.finding.element.uri).toBe(templateUri)
    expect(result?.ranking.leading?.kind).toBe('inline')
    expect(result?.ranking.leading?.declaration.value).toBe('red')
    expect(result?.ranking.unresolvedInlineStyles).toEqual([])
  })
})
