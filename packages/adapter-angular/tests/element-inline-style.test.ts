import type { SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import type { ClassBindingScope } from '../src/class-binding-scope.js'
import { analyzeTemplate } from '../src/template-analysis.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

const uri = 'file:///card.component.html'

function analyze(content: string, scope: ClassBindingScope = 'native') {
  return analyzeTemplate(
    createExternalTemplateSource({
      uri,
      languageId: 'html',
      content,
    }),
    undefined,
    scope,
  ).inlineStyles
}

function read(content: string, location: SourceLocation | undefined): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('Angular authored element styling', () => {
  it('retains authored static declaration-list content', () => {
    const content = '<div style="color: red; margin: 8px"></div>'
    const [style] = analyze(content)

    expect(style?.entries).toEqual([])
    expect(style?.content?.languageId).toBe('css')
    expect(style?.content?.mappedContent?.value).toBe('color: red; margin: 8px')
    expect(read(content, style?.content?.location)).toBe('color: red; margin: 8px')
    expect(style?.element.uri).toBe(uri)
  })

  it('preserves complete authored entity ranges', () => {
    const content = '<div style="color: &#114;ed"></div>'
    const [style] = analyze(content)
    const mapped = style?.content?.mappedContent

    expect(mapped?.value).toBe('color: red')
    expect(mapped?.ranges[7]).toEqual({
      startOffset: 7,
      endOffset: 13,
    })
  })

  it('preserves empty style attributes', () => {
    const [style] = analyze('<div style=""></div>')

    expect(style?.entries).toEqual([])
    expect(style?.content?.mappedContent?.value ?? '').toBe('')
  })

  it.each([
    ['[style.color]', "'red'", 'color', 'red'],
    ['[style.width.px]', '120', 'width', '120px'],
    ['[style.font-size.rem]', '2', 'font-size', '2rem'],
    ['[style.margin-top.px]', '-8', 'margin-top', '-8px'],
    ['[style.opacity]', '0.5', 'opacity', '0.5'],
    ['[style.--Size]', "'8px'", '--Size', '8px'],
    ['bind-style.color', "'red'", 'color', 'red'],
  ])('normalizes %s with %s', (binding, expression, property, value) => {
    const content = `<div ${binding}="${expression}"></div>`
    const [style] = analyze(content)
    const declaration = style?.declarationInputs?.declarations[0]

    expect(style?.declarationInputs?.complete).toBe(true)
    expect(declaration).toMatchObject({ property, value })
    expect(read(content, declaration?.propertyLocation)).toBe(property)
    expect(read(content, declaration?.valueLocation)).toBe(expression)
  })

  it('preserves authored numeric values independently of CSS serialization', () => {
    const [style] = analyze('<div [style.width.px]="120"></div>')

    expect(style?.entries).toMatchObject([{ kind: 'static', property: 'width', value: 120 }])

    expect(style?.declarationInputs?.declarations[0]?.value).toBe('120px')
  })

  it('does not automatically add React-style pixel units', () => {
    const [style] = analyze('<div [style.width]="120"></div>')

    expect(style?.declarationInputs?.declarations[0]?.value).toBe('120')
  })

  it('retains statically named dynamic property evidence', () => {
    const [style] = analyze('<div [style.color]="themeColor"></div>')

    expect(style?.entries).toMatchObject([
      { kind: 'unresolved', property: 'color', expression: 'themeColor' },
    ])
    expect(style?.declarationInputs?.complete).toBe(false)
    expect(style?.declarationInputs?.declarations).toEqual([])
  })

  it.each(['null', 'undefined', 'false', "''", "'red !important'", "'red; margin: 8px'"])(
    'does not invent a declaration for %s',
    (expression) => {
      const [style] = analyze(`<div [style.color]="${expression}"></div>`)

      expect(style?.declarationInputs?.complete).toBe(false)
      expect(style?.declarationInputs?.declarations).toEqual([])
    },
  )

  it('retains a supported single-property literal map', () => {
    const [style] = analyze(`<div [style]="{ color: 'red' }"></div>`)

    expect(style?.entries).toMatchObject([{ kind: 'static', property: 'color', value: 'red' }])
    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [{ property: 'color', value: 'red' }],
    })
  })

  it('preserves multiple map assignments without inventing their cascade order', () => {
    const [style] = analyze(`<div [style]="{ color: 'red', width: '12px' }"></div>`)

    expect(style?.declarationInputs).toMatchObject({
      complete: false,
      declarations: [
        { property: 'color', value: 'red' },
        { property: 'width', value: '12px' },
      ],
    })
  })

  it('retains known map members alongside unresolved members', () => {
    const [style] = analyze(`<div [style]="{ color: 'red', width: size }"></div>`)

    expect(style?.entries).toMatchObject([
      { kind: 'static', property: 'color', value: 'red' },
      { kind: 'unresolved', property: 'width', expression: 'size' },
    ])
    expect(style?.declarationInputs?.complete).toBe(false)
    expect(style?.declarationInputs?.declarations).toHaveLength(1)
  })

  it('retains authored duplicate map entries without asserting a winner', () => {
    const [style] = analyze(`<div [style]="{ color: 'red', color: 'blue' }"></div>`)

    expect(style?.entries).toHaveLength(2)
    expect(style?.declarationInputs?.complete).toBe(false)
  })

  it('preserves empty native style maps', () => {
    const [style] = analyze('<div [style]="{}"></div>')

    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [],
    })
  })

  it('retains literal style-string content conservatively', () => {
    const content = `<div [style]="'color: red'"></div>`
    const [style] = analyze(content)

    expect(style?.content?.mappedContent?.value).toBe('color: red')
    expect(read(content, style?.content?.location)).toBe('color: red')
    expect(style?.entries).toHaveLength(1)
  })

  it.each([
    '<div style="color: {{ color }}"></div>',
    '<div [style]="styles"></div>',
    '<div [ngStyle]="styles"></div>',
    `<div [attr.style]="'color: red'"></div>`,
  ])('retains unresolved styling: %s', (content) => {
    const [style] = analyze(content)

    expect(style?.entries[0]?.kind).toBe('unresolved')
    expect(style?.content).toBeUndefined()
    expect(style?.declarationInputs?.declarations ?? []).toEqual([])
  })

  it('does not assume NgStyle directive semantics from an attribute name', () => {
    const [style] = analyze(`<div [ngStyle]="{ color: 'red', 'width.px': 120 }"></div>`, 'unknown')

    expect(style?.entries).toMatchObject([
      { property: 'color', kind: 'static', value: 'red' },
      { property: 'width.px', kind: 'static', value: 120 },
    ])
    expect(style?.declarationInputs).toMatchObject({
      complete: false,
      declarations: [],
    })
  })

  it('does not assume custom component style-map semantics', () => {
    const [style] = analyze('<app-card [style]="{}"></app-card>')

    expect(style?.declarationInputs).toMatchObject({
      complete: false,
      declarations: [],
    })
  })

  it('retains direct style property evidence in an unknown scope', () => {
    const [style] = analyze(`<div [style.color]="'red'"></div>`, 'unknown')

    expect(style?.declarationInputs).toMatchObject({
      complete: false,
      declarations: [{ property: 'color', value: 'red' }],
    })
  })

  it.each([
    `<div style="color: blue" [style.color]="'red'"></div>`,
    `<div [style.color]="'red'" style="color: blue"></div>`,
  ])('does not establish styling precedence through authored attribute order', (content) => {
    const styles = analyze(content)

    expect(styles).toHaveLength(2)
    expect(styles.find((style) => style.content)?.entries).toHaveLength(1)
    expect(styles.find((style) => style.declarationInputs)?.declarationInputs?.complete).toBe(false)
  })

  it('ignores binding-like attributes inside non-bindable descendants', () => {
    const styles = analyze(`<div ngNonBindable><p [style.color]="'red'"></p></div>`)

    expect(styles).toEqual([])
  })

  it('preserves actual static styling inside non-bindable descendants', () => {
    const styles = analyze('<div ngNonBindable><p style="color: red"></p></div>')

    expect(styles).toHaveLength(1)
    expect(styles[0]?.content?.mappedContent?.value).toBe('color: red')
  })

  it('does not treat special Angular containers as rendered elements', () => {
    const [style] = analyze('<ng-container style="color: red"></ng-container>')

    expect(style?.entries[0]?.kind).toBe('unresolved')
    expect(style?.content).toBeUndefined()
  })

  it('preserves separate findings and authored element order', () => {
    const styles = analyze('<section style="color: red"><p style="color: blue"></p></section>')

    expect(styles).toHaveLength(2)
    expect(styles.map((style) => style.content?.mappedContent?.value)).toEqual([
      'color: red',
      'color: blue',
    ])
    expect(styles[0]?.element).not.toEqual(styles[1]?.element)
  })

  it('does not invent styles for ordinary Angular attributes', () => {
    expect(analyze('<div class="card" [title]="title"></div>')).toEqual([])
  })
})
