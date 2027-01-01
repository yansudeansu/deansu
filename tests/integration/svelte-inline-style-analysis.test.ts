import { describe, expect, it } from 'vitest'
import { collectContextualInlineStyles } from '../../packages/core/src/contextual-inline-styles.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const uri = 'file:///tests/fixtures/projects/svelte-inline-style/Card.svelte'

async function analyze(content: string) {
  const { analyzer } = createFixtureProjectAnalyzer({
    name: 'svelte-inline-style',
    documents: [{ uri, languageId: 'svelte', content }],
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Svelte project inline style interpretation', () => {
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
    const content = '<p style="color: &#114;ed"></p>'
    const project = await analyze(content)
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

  it('interprets style directives through shared declaration interpretation', async () => {
    const project = await analyze('<div style:width={"8px"}></div>')

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: 'width',
      value: '8px',
    })
  })

  it('preserves important style directives and authored locations', async () => {
    const content = '<div style:color|important="red"></div>'
    const project = await analyze(content)
    const inline = project.inlineStyles?.[0]
    const declaration = inline?.declarations[0]

    expect(inline?.status).toBe('complete')
    expect(declaration).toMatchObject({
      property: 'color',
      value: 'red',
      important: true,
    })
    expect(declaration?.propertyLocation?.uri).toBe(uri)
    expect(declaration?.valueLocation?.uri).toBe(uri)
    expect(
      content.slice(
        declaration?.propertyLocation?.range.start.offset,
        declaration?.propertyLocation?.range.end.offset,
      ),
    ).toBe('color')
    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe('red')
    expect(inline?.finding.declarationInputs?.declarations[0]?.important).toBe(true)
  })

  it('preserves unresolved style directives', async () => {
    const project = await analyze('<div style:color={color}></div>')

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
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

describe('Svelte contextual inline cascade evidence', () => {
  function contextual(project: Awaited<ReturnType<typeof analyze>>, property = 'color') {
    const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
    const associations = collectContextualStylesheets(project, contexts).filter(
      ({ context }) => context.documentUri === uri && context.kind === 'document',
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

  it('retains important style directives as contextual candidates', async () => {
    const project = await analyze('<div style:color|important="red"></div>')
    const [result] = contextual(project)

    expect(result?.inlineStyles).toHaveLength(1)
    expect(result?.ranking.leading?.kind).toBe('inline')
    expect(result?.ranking.leading?.declaration).toMatchObject({
      property: 'color',
      value: 'red',
      important: true,
    })
    expect(result?.ranking.unresolvedInlineStyles).toEqual([])
  })

  it.each([
    '<div style={styles}></div>',
    '<div style:color={themeColor}></div>',
    '<div style:color|important={themeColor}></div>',
    '<div {...attributes}></div>',
  ])('does not confirm unresolved styling contributions: %s', async (content) => {
    const project = await analyze(content)
    const [result] = contextual(project)

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('retains known important evidence without resolving competing assignments', async () => {
    const project = await analyze('<div style="color: red" style:color|important="blue"></div>')
    const [result] = contextual(project)

    expect(result?.inlineStyles).toHaveLength(2)
    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.uncertain).toContainEqual(
      expect.objectContaining({
        kind: 'inline',
        declaration: expect.objectContaining({
          property: 'color',
          value: 'blue',
          important: true,
        }),
      }),
    )
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(2)
  })
})
