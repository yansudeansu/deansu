import { describe, expect, it } from 'vitest'
import { collectContextualInlineStyles } from '../../packages/core/src/contextual-inline-styles.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const uri = 'file:///tests/fixtures/projects/react-inline-style/App.tsx'

async function analyze(content: string) {
  const { analyzer } = createFixtureProjectAnalyzer({
    name: 'react-inline-style',
    documents: [{ uri, languageId: 'typescriptreact', content }],
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('React project inline style interpretation', () => {
  it('interprets supported intrinsic element style objects', async () => {
    const project = await analyze('const view = <div style={{ color: "red", marginTop: 8 }} />')

    expect(project.inlineStyles).toHaveLength(1)

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('complete')
    expect(inline?.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['color', 'red'],
      ['margin-top', '8px'],
    ])
  })

  it('preserves authored entries independently of interpreted declarations', async () => {
    const project = await analyze('const view = <div style={{ marginTop: 8 }} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.finding.entries[0]).toMatchObject({
      kind: 'static',
      property: 'marginTop',
      value: 8,
    })

    expect(inline?.declarations[0]).toMatchObject({
      property: 'margin-top',
      value: '8px',
    })
  })

  it('preserves authored property and value locations', async () => {
    const content = 'const view = <div style={{ marginTop: 8 }} />'
    const project = await analyze(content)
    const declaration = project.inlineStyles?.[0]?.declarations[0]

    expect(declaration?.location.uri).toBe(uri)

    expect(
      content.slice(
        declaration?.location.range.start.offset,
        declaration?.location.range.end.offset,
      ),
    ).toBe('marginTop: 8')

    expect(
      content.slice(
        declaration?.propertyLocation?.range.start.offset,
        declaration?.propertyLocation?.range.end.offset,
      ),
    ).toBe('marginTop')

    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe('8')
  })

  it('preserves effective object ordering after duplicate writes', async () => {
    const project = await analyze(
      'const view = <div style={{ marginTop: 8, margin: 12, marginTop: 16 }} />',
    )

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('complete')
    expect(inline?.finding.entries).toHaveLength(3)

    expect(inline?.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['margin-top', '16px'],
      ['margin', '12px'],
    ])
  })

  it('interprets unitless values and custom properties', async () => {
    const project = await analyze(
      'const view = <div style={{ opacity: 0.5, zIndex: 2, "--Size": 8 }} />',
    )

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('complete')

    expect(inline?.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['opacity', '0.5'],
      ['z-index', '2'],
      ['--Size', '8'],
    ])
  })

  it('retains supported declarations alongside unresolved values', async () => {
    const project = await analyze(
      'const view = <div style={{ color: "red", width: dynamicWidth }} />',
    )

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('incomplete')
    expect(inline?.declarations.map(({ property }) => property)).toEqual(['color'])

    expect(inline?.finding.entries[1]).toMatchObject({
      kind: 'unresolved',
      property: 'width',
      expression: 'dynamicWidth',
    })
  })

  it('preserves uncertainty introduced by object spreads', async () => {
    const project = await analyze('const view = <div style={{ color: "red", ...otherStyles }} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('incomplete')
    expect(inline?.declarations[0]?.value).toBe('red')
  })

  it('preserves uncertainty introduced by JSX spread attributes', async () => {
    const project = await analyze('const view = <div style={{ color: "red" }} {...props} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('incomplete')
    expect(inline?.declarations[0]?.value).toBe('red')
  })

  it('does not assume custom component props are intrinsic styles', async () => {
    const project = await analyze('const view = <Card style={{ color: "red" }} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('unsupported')
    expect(inline?.finding.entries).toHaveLength(1)
    expect(inline?.declarations).toEqual([])
  })

  it('does not assume custom element property semantics', async () => {
    const project = await analyze('const view = <custom-card style={{ color: "red" }} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('unsupported')
    expect(inline?.declarations).toEqual([])
  })

  it('preserves unresolved whole-object expressions', async () => {
    const project = await analyze('const view = <div style={dynamicStyles} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('unsupported')
    expect(inline?.declarations).toEqual([])
    expect(inline?.finding.entries[0]).toMatchObject({
      kind: 'unresolved',
      expression: 'dynamicStyles',
    })
  })

  it('preserves unresolved styling from spread-only JSX attributes', async () => {
    const project = await analyze('const view = <div {...props} />')

    expect(project.inlineStyles).toHaveLength(1)

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('unsupported')
    expect(inline?.declarations).toEqual([])
    expect(inline?.finding.entries[0]).toMatchObject({
      kind: 'unresolved',
      expression: '{...props}',
    })
  })

  it('preserves exact authored spread attribute locations', async () => {
    const content = 'const view = <div {...props} />'
    const project = await analyze(content)
    const finding = project.inlineStyles?.[0]?.finding

    expect(finding?.location.uri).toBe(uri)
    expect(
      content.slice(finding?.location.range.start.offset, finding?.location.range.end.offset),
    ).toBe('{...props}')
  })

  it('preserves separate unresolved JSX spread attributes', async () => {
    const project = await analyze('const view = <div {...first} {...second} />')

    expect(project.inlineStyles).toHaveLength(2)
    expect(project.inlineStyles?.map(({ status }) => status)).toEqual([
      'unsupported',
      'unsupported',
    ])
  })

  it('preserves uncertainty when a spread precedes an explicit style', async () => {
    const project = await analyze('const view = <div {...props} style={{ color: "red" }} />')

    expect(project.inlineStyles).toHaveLength(1)
    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations[0]?.value).toBe('red')
  })

  it('does not invent inline evidence for ordinary attributes', async () => {
    const project = await analyze('const view = <div id="card" className="card" />')

    expect(project.inlineStyles).toEqual([])
  })

  it('preserves uncertainty when an empty shorthand follows a longhand', async () => {
    const project = await analyze('const view = <div style={{ marginTop: 8, margin: null }} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('incomplete')
    expect(inline?.finding.entries).toHaveLength(2)
    expect(inline?.declarations[0]).toMatchObject({
      property: 'margin-top',
      value: '8px',
    })
  })

  it('preserves uncertainty when an empty longhand follows a shorthand', async () => {
    const project = await analyze('const view = <div style={{ margin: 8, marginTop: "" }} />')

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: 'margin',
      value: '8px',
    })
  })

  it('conservatively preserves mixed empty and nonempty assignments', async () => {
    const project = await analyze('const view = <div style={{ color: "red", width: null }} />')

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations).toHaveLength(1)
  })

  it('preserves complete objects containing only empty assignments', async () => {
    const project = await analyze('const view = <div style={{ color: null, width: "" }} />')

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
  })

  it('preserves effective empty duplicate property assignments', async () => {
    const project = await analyze('const view = <div style={{ color: "red", color: null }} />')

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.finding.entries).toHaveLength(2)
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
  })

  it('preserves uncertainty for normalized property collisions', async () => {
    const project = await analyze(
      'const view = <div style={{ cssFloat: "left", float: "right" }} />',
    )

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('incomplete')
    expect(inline?.finding.entries).toHaveLength(2)
    expect(inline?.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['float', 'left'],
      ['float', 'right'],
    ])
  })

  it('preserves uncertainty for empty normalized property collisions', async () => {
    const project = await analyze('const view = <div style={{ cssFloat: "left", float: null }} />')

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations).toHaveLength(1)
  })

  it('preserves empty style objects', async () => {
    const project = await analyze('const view = <div style={{}} />')

    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('complete')
    expect(inline?.declarations).toEqual([])
  })

  it('does not introduce synthetic stylesheet rules', async () => {
    const project = await analyze('const view = <div style={{ color: "red" }} />')

    expect(project.inlineStyles?.[0]?.declarations).toHaveLength(1)
    expect(project.findings.styleRules).toEqual([])
    expect(project.contextualFindings.styleRules).toEqual([])
  })

  it('preserves immutable declaration input snapshots', async () => {
    const project = await analyze('const view = <div style={{ marginTop: 8 }} />')

    const inputs = project.inlineStyles?.[0]?.finding.declarationInputs
    const input = inputs?.declarations[0]

    expect(inputs).toBeDefined()
    expect(input).toBeDefined()
    expect(Object.isFrozen(inputs)).toBe(true)
    expect(Object.isFrozen(inputs?.declarations)).toBe(true)
    expect(Object.isFrozen(input)).toBe(true)
    expect(Object.isFrozen(input?.location)).toBe(true)
    expect(Object.isFrozen(input?.location.range)).toBe(true)
    expect(Object.isFrozen(input?.propertyLocation.range)).toBe(true)
    expect(Object.isFrozen(input?.valueLocation.range)).toBe(true)
    expect(Object.isFrozen(input?.valueLocation.range.start)).toBe(true)
  })

  it('preserves separate authored element attachments', async () => {
    const project = await analyze(
      'const view = <><div style={{ color: "red" }} /><div style={{ color: "blue" }} /></>',
    )

    expect(project.inlineStyles).toHaveLength(2)

    expect(project.inlineStyles?.map(({ declarations }) => declarations[0]?.value)).toEqual([
      'red',
      'blue',
    ])

    expect(project.inlineStyles?.[0]?.finding.element).not.toEqual(
      project.inlineStyles?.[1]?.finding.element,
    )
  })
})

describe('React contextual inline cascade evidence', () => {
  async function contextual(content: string, property = 'color') {
    const project = await analyze(content)
    const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
    const associations = collectContextualStylesheets(project, contexts)
    const association = associations.find(({ context }) => context.documentUri === uri)

    if (!association) {
      throw new Error('Expected React markup context')
    }

    return collectMarkupTargets(association.context)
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
      }))
  }

  it('retains supported inline declarations as contextual candidates', async () => {
    const [result] = await contextual('const view = <div style={{ color: "red" }} />')

    expect(result?.inlineStyles).toHaveLength(1)
    expect(result?.ranking.leading?.kind).toBe('inline')
    expect(result?.ranking.leading?.declaration.value).toBe('red')
    expect(result?.ranking.unresolvedInlineStyles).toEqual([])
  })

  it('retains effective shorthand and longhand order', async () => {
    const [result] = await contextual(
      'const view = <div style={{ marginTop: 8, margin: 12 }} />',
      'margin-top',
    )

    expect(result?.ranking.leading?.declaration.property).toBe('margin')
    expect(result?.ranking.lowerPriority[0]?.candidate.declaration.property).toBe('margin-top')
    expect(result?.ranking.lowerPriority[0]?.reason).toBe('source-order')
  })

  it('does not confirm unresolved dynamic style expressions', async () => {
    const [result] = await contextual('const view = <div style={dynamicStyles} />')

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('preserves uncertainty from spread-only attributes', async () => {
    const [result] = await contextual('const view = <div {...props} />')

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('retains known candidates from incomplete style objects', async () => {
    const [result] = await contextual(
      'const view = <div style={{ color: "red", width: dynamicWidth }} />',
    )

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.uncertain[0]?.declaration.value).toBe('red')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('keeps contextual inline styles attached to their own elements', async () => {
    const results = await contextual(
      'const view = <><div style={{ color: "red" }} /><div style={{ color: "blue" }} /><div /></>',
    )

    expect(results).toHaveLength(3)
    expect(results.map(({ ranking }) => ranking.leading?.declaration.value)).toEqual([
      'red',
      'blue',
      undefined,
    ])
  })

  it('does not attach ancestor inline declarations to descendants', async () => {
    const results = await contextual('const view = <div style={{ color: "red" }}><div /></div>')

    expect(results).toHaveLength(2)
    expect(results[0]?.inlineStyles).toHaveLength(1)
    expect(results[1]?.inlineStyles).toEqual([])
  })

  it('does not infer runtime stylesheet order from React markup', async () => {
    const [result] = await contextual('const view = <div style={{ color: "red" }} />')

    expect(result?.ranking.orderEstablished).toBe(false)
    expect(result?.ranking.status).toBe('uncertain')
  })

  it.each(['<Card style={{}} />', '<custom-card style={{}} />'])(
    'does not assume empty custom style props are DOM styles: %s',
    async (markup) => {
      const project = await analyze(`const view = ${markup}`)

      expect(project.inlineStyles).toHaveLength(1)
      expect(project.inlineStyles?.[0]?.status).toBe('unsupported')
      expect(project.inlineStyles?.[0]?.finding.entries).toEqual([
        expect.objectContaining({
          kind: 'unresolved',
          expression: '{}',
        }),
      ])
      expect(project.inlineStyles?.[0]?.declarations).toEqual([])
    },
  )
})

describe('React custom element inline style boundaries', () => {
  it.each([
    '<UI.Card style={{}} />',
    '<custom-card style={{}} />',
    '<button is="custom-button" style={{}} />',
    '<button is={elementName} style={{}} />',
  ])('preserves unsupported empty style evidence: %s', async (markup) => {
    const content = `const view = ${markup}`
    const project = await analyze(content)
    const inline = project.inlineStyles?.[0]

    expect(project.inlineStyles).toHaveLength(1)
    expect(inline?.status).toBe('unsupported')
    expect(inline?.declarations).toEqual([])
    expect(inline?.finding.entries).toHaveLength(1)

    const entry = inline?.finding.entries[0]

    expect(entry).toMatchObject({
      kind: 'unresolved',
      expression: '{}',
    })

    expect(
      content.slice(entry?.location.range.start.offset, entry?.location.range.end.offset),
    ).toBe('{}')
  })

  it.each([
    '<button is="custom-button" style={{ color: "red" }} />',
    '<button is={elementName} style={{ color: "red" }} />',
    '<UI.Card style={{ color: "red" }} />',
  ])('preserves authored properties without assuming DOM semantics: %s', async (markup) => {
    const project = await analyze(`const view = ${markup}`)
    const inline = project.inlineStyles?.[0]

    expect(project.inlineStyles).toHaveLength(1)
    expect(inline?.status).toBe('unsupported')
    expect(inline?.declarations).toEqual([])
    expect(inline?.finding.entries[0]).toMatchObject({
      kind: 'static',
      property: 'color',
      value: 'red',
    })
    expect(inline?.finding.declarationInputs).toBeUndefined()
  })

  it('retains supported empty intrinsic styling', async () => {
    const project = await analyze('const view = <button style={{}} />')

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
    expect(project.inlineStyles?.[0]?.finding.entries).toEqual([])
  })

  it('does not invent styling for customized elements without style props', async () => {
    const project = await analyze('const view = <button is="custom-button" />')

    expect(project.inlineStyles ?? []).toEqual([])
  })
})
