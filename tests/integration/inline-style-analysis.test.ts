import { describe, expect, it } from 'vitest'
import { collectContextualInlineStyles } from '../../packages/core/src/contextual-inline-styles.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { getMarkupTargetKey } from '../../packages/core/src/markup-context-identity.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const uri = 'file:///tests/fixtures/projects/inline-style/index.html'

async function analyze(content: string) {
  const { analyzer } = createFixtureProjectAnalyzer({
    name: 'inline-style',
    documents: [{ uri, languageId: 'html', content }],
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('Project inline style interpretation', () => {
  it('interprets inline declarations without introducing stylesheet rules', async () => {
    const project = await analyze('<p style="color: red; margin: 10px"></p>')
    const inline = project.inlineStyles?.[0]

    expect(project.inlineStyles).toHaveLength(1)
    expect(inline?.status).toBe('complete')
    expect(inline?.declarations.map(({ property }) => property)).toEqual(['color', 'margin'])
    expect(project.contextualFindings.inlineStyles).toHaveLength(1)
    expect(project.findings.styleRules).toEqual([])
    expect(project.contextualFindings.styleRules).toEqual([])
  })

  it('projects declaration and value locations into the original document', async () => {
    const content = '<p style="color: red; margin: 10px"></p>'
    const project = await analyze(content)
    const declaration = project.inlineStyles?.[0]?.declarations[1]

    expect(declaration?.location.uri).toBe(uri)
    expect(
      content.slice(
        declaration?.location.range.start.offset,
        declaration?.location.range.end.offset,
      ),
    ).toBe('margin: 10px')
    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe('10px')
  })

  it('projects decoded values into complete authored entity ranges', async () => {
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

  it('preserves declaration order and importance', async () => {
    const project = await analyze('<p style="color: red !important; color: blue"></p>')

    expect(project.inlineStyles?.[0]?.declarations.map(({ important }) => important)).toEqual([
      true,
      false,
    ])
  })

  it('retains incomplete interpretation evidence', async () => {
    const project = await analyze('<p style="color: red; broken"></p>')

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations[0]?.property).toBe('color')
  })

  it('keeps separate element attachments', async () => {
    const project = await analyze('<p style="color: red"></p><p style="color: blue"></p>')

    expect(project.inlineStyles).toHaveLength(2)
    expect(project.inlineStyles?.[0]?.finding.element).not.toEqual(
      project.inlineStyles?.[1]?.finding.element,
    )
  })

  it('preserves immutable interpreted declaration evidence', async () => {
    const project = await analyze('<p style="color: red"></p>')
    const inline = project.inlineStyles?.[0]

    expect(Object.isFrozen(project.inlineStyles)).toBe(true)
    expect(Object.isFrozen(inline)).toBe(true)
    expect(Object.isFrozen(inline?.declarations)).toBe(true)
    expect(Object.isFrozen(inline?.declarations[0])).toBe(true)
    expect(Object.isFrozen(inline?.declarations[0]?.location.range)).toBe(true)
  })

  it('preserves empty inline declaration lists', async () => {
    const project = await analyze('<p style=""></p>')

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
  })

  it('does not invent inline declarations for elements without styles', async () => {
    const project = await analyze('<p>Card</p>')

    expect(project.inlineStyles).toEqual([])
  })
})

describe('Contextual inline style association', () => {
  async function associate(content: string) {
    const project = await analyze(content)
    const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
    const context = contexts.find((candidate) => candidate.documentUri === uri)

    if (!context) {
      throw new Error('Expected markup context')
    }

    return collectMarkupTargets(context)
      .filter(({ element }) => element.tagName === 'p')
      .map((target) => ({
        target,
        associations: collectContextualInlineStyles(project, target),
      }))
  }

  it('associates declarations with their authored element only', async () => {
    const results = await associate('<p style="color: red"></p><p style="color: blue"></p><p></p>')

    expect(results).toHaveLength(3)
    expect(
      results.map(({ associations }) =>
        associations.flatMap(({ analysis }) => analysis.declarations.map(({ value }) => value)),
      ),
    ).toEqual([['red'], ['blue'], []])
  })

  it('does not associate ancestor inline styles with descendants', async () => {
    const results = await associate('<div style="color: red"><p></p></div>')

    expect(results).toHaveLength(1)
    expect(results[0]?.associations).toEqual([])
  })

  it('preserves incomplete interpretation evidence', async () => {
    const results = await associate('<p style="color: red; broken"></p>')

    const associations = results[0]?.associations

    expect(associations).toHaveLength(1)
    expect(associations?.[0]?.analysis.status).toBe('incomplete')
  })

  it('preserves empty authored inline styles', async () => {
    const results = await associate('<p style=""></p>')

    const associations = results[0]?.associations

    expect(associations).toHaveLength(1)
    expect(associations?.[0]?.analysis.declarations).toEqual([])
  })

  it('preserves contextual identity and immutable associations', async () => {
    const results = await associate('<p style="color: red"></p><p style="color: red"></p>')

    const first = results[0]
    const second = results[1]

    if (!first || !second) {
      throw new Error('Expected two markup targets')
    }

    const association = first.associations[0]

    expect(association?.targetKey).toBe(getMarkupTargetKey(first.target))
    expect(association?.key).not.toBe(second.associations[0]?.key)
    expect(Object.isFrozen(first.associations)).toBe(true)
    expect(Object.isFrozen(association)).toBe(true)
  })
})

describe('Contextual inline interpretation completeness', () => {
  async function fixture() {
    const project = await analyze('<p style="color: red"></p><p></p>')
    const context = collectMarkupContexts(
      project.effectiveDocuments,
      project.externalTemplates,
    ).find((candidate) => candidate.documentUri === uri)

    if (!context) {
      throw new Error('Expected markup context')
    }

    const targets = collectMarkupTargets(context).filter(({ element }) => element.tagName === 'p')

    const [styled, unstyled] = targets
    const interpretation = project.inlineStyles?.[0]

    if (!styled || !unstyled || !interpretation) {
      throw new Error('Expected inline style fixture')
    }

    return { project, styled, unstyled, interpretation }
  }

  it('preserves authored evidence when interpretations are unavailable', async () => {
    const { styled } = await fixture()
    const associations = collectContextualInlineStyles({}, styled)

    expect(associations).toHaveLength(1)
    expect(associations[0]?.analysis.status).toBe('unsupported')
    expect(associations[0]?.analysis.declarations).toEqual([])
    expect(associations[0]?.analysis.finding).toBeDefined()
  })

  it('preserves authored evidence when interpretations are empty', async () => {
    const { styled } = await fixture()
    const associations = collectContextualInlineStyles({ inlineStyles: [] }, styled)

    expect(associations).toHaveLength(1)
    expect(associations[0]?.analysis.status).toBe('unsupported')
  })

  it('does not invent declarations from duplicate interpretations', async () => {
    const { styled, interpretation } = await fixture()
    const associations = collectContextualInlineStyles(
      { inlineStyles: [interpretation, interpretation] },
      styled,
    )

    expect(associations).toHaveLength(1)
    expect(associations[0]?.analysis.status).toBe('unsupported')
    expect(associations[0]?.analysis.declarations).toEqual([])
  })

  it('does not invent uncertainty for an unstyled element', async () => {
    const { unstyled } = await fixture()

    expect(collectContextualInlineStyles({}, unstyled)).toEqual([])
  })

  it('does not attach interpretations to unrelated elements', async () => {
    const { unstyled, interpretation } = await fixture()

    expect(collectContextualInlineStyles({ inlineStyles: [interpretation] }, unstyled)).toEqual([])
  })

  it('preserves immutable missing interpretation evidence', async () => {
    const { styled } = await fixture()
    const associations = collectContextualInlineStyles({}, styled)
    const analysis = associations[0]?.analysis

    expect(Object.isFrozen(associations)).toBe(true)
    expect(Object.isFrozen(associations[0])).toBe(true)
    expect(Object.isFrozen(analysis)).toBe(true)
    expect(Object.isFrozen(analysis?.declarations)).toBe(true)
  })

  it('preserves contextual identity when interpretation is missing', async () => {
    const { styled, project } = await fixture()

    const complete = collectContextualInlineStyles(project, styled)
    const missing = collectContextualInlineStyles({}, styled)

    expect(missing[0]?.key).toBe(complete[0]?.key)
    expect(missing[0]?.analysis.finding).toEqual(complete[0]?.analysis.finding)
  })
})
