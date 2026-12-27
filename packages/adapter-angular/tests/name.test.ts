import { HtmlParser } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { normalizeAttributeName, normalizeElementName } from '../src/name.js'

const htmlNamespace = 'http://www.w3.org/1999/xhtml'
const svgNamespace = 'http://www.w3.org/2000/svg'
const mathNamespace = 'http://www.w3.org/1998/Math/MathML'
const xlinkNamespace = 'http://www.w3.org/1999/xlink'
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace'
const xmlnsNamespace = 'http://www.w3.org/2000/xmlns/'

function parseElements(content: string) {
  const parsed = new HtmlParser().parse(content, 'file:///card.component.html', {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  expect(parsed.errors).toEqual([])

  return collectAuthoredElements(parsed.rootNodes).map(({ element }) => element)
}

describe('normalizeElementName', () => {
  it.each([
    'div',
    'DIV',
    'section',
    'app-card',
    'MyComponent',
    'ng-container',
    'ng-template',
    'ng-content',
    'template',
  ])('preserves the HTML element name %s', (name) => {
    expect(normalizeElementName(name)).toEqual({
      tagName: name,
      namespace: htmlNamespace,
    })
  })

  it.each(['svg', 'g', 'circle', 'path', 'foreignObject', 'linearGradient'])(
    'normalizes SVG element %s',
    (name) => {
      expect(normalizeElementName(`:svg:${name}`)).toEqual({
        tagName: name,
        namespace: svgNamespace,
      })
    },
  )

  it.each(['math', 'mrow', 'mi', 'mo', 'mn'])('normalizes MathML element %s', (name) => {
    expect(normalizeElementName(`:math:${name}`)).toEqual({
      tagName: name,
      namespace: mathNamespace,
    })
  })

  it.each([
    ['custom', 'widget'],
    ['example', 'Widget'],
    ['SVG', 'circle'],
    ['constructor', 'widget'],
    ['__proto__', 'widget'],
  ])('preserves unknown qualified element %s:%s', (prefix, name) => {
    expect(normalizeElementName(`:${prefix}:${name}`)).toEqual({
      tagName: `${prefix}:${name}`,
    })
  })
})

describe('normalizeAttributeName', () => {
  it.each(['class', 'id', 'ID', 'disabled', 'data-Test', 'aria-label', 'viewBox', 'ngNonBindable'])(
    'preserves unqualified attribute %s',
    (name) => {
      expect(normalizeAttributeName(name)).toEqual({ name })
    },
  )

  it.each(['href', 'title', 'type'])('normalizes XLink attribute %s', (name) => {
    expect(normalizeAttributeName(`:xlink:${name}`)).toEqual({
      name,
      prefix: 'xlink',
      namespace: xlinkNamespace,
    })
  })

  it.each(['lang', 'space', 'base'])('normalizes XML attribute %s', (name) => {
    expect(normalizeAttributeName(`:xml:${name}`)).toEqual({
      name,
      prefix: 'xml',
      namespace: xmlNamespace,
    })
  })

  it('normalizes the default namespace declaration', () => {
    expect(normalizeAttributeName('xmlns')).toEqual({
      name: 'xmlns',
      namespace: xmlnsNamespace,
    })
  })

  it.each(['svg', 'xlink', 'custom'])('normalizes namespace declaration %s', (name) => {
    expect(normalizeAttributeName(`:xmlns:${name}`)).toEqual({
      name,
      prefix: 'xmlns',
      namespace: xmlnsNamespace,
    })
  })

  it.each([
    ['custom', 'attribute'],
    ['example', 'Value'],
    ['XLINK', 'href'],
    ['constructor', 'attribute'],
    ['__proto__', 'attribute'],
  ])('preserves unknown attribute prefix %s:%s', (prefix, name) => {
    expect(normalizeAttributeName(`:${prefix}:${name}`)).toEqual({
      name,
      prefix,
    })
  })

  it.each([
    '[class.active]',
    '[attr.xlink:href]',
    '[attr.xml:lang]',
    'bind-class',
    '(click)',
    '[(ngModel)]',
    '*ngIf',
    '#card',
  ])('does not reinterpret Angular syntax %s', (name) => {
    expect(normalizeAttributeName(name)).toEqual({ name })
  })
})

describe('Angular parser name normalization', () => {
  it('preserves authored element casing', () => {
    const elements = parseElements('<DIV><MyComponent /></DIV>')

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'DIV', namespace: htmlNamespace },
      { tagName: 'MyComponent', namespace: htmlNamespace },
    ])
  })

  it('preserves authored attribute casing', () => {
    const elements = parseElements('<DIV ID="card" data-Test="value"></DIV>')

    expect(
      elements.flatMap((element) =>
        element.attrs.map((attribute) => normalizeAttributeName(attribute.name)),
      ),
    ).toEqual([{ name: 'ID' }, { name: 'data-Test' }])
  })

  it('normalizes inherited SVG namespaces', () => {
    const elements = parseElements('<svg><g><circle /></g></svg>')

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'svg', namespace: svgNamespace },
      { tagName: 'g', namespace: svgNamespace },
      { tagName: 'circle', namespace: svgNamespace },
    ])
  })

  it('normalizes inherited MathML namespaces', () => {
    const elements = parseElements('<math><mrow><mi>x</mi></mrow></math>')

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'math', namespace: mathNamespace },
      { tagName: 'mrow', namespace: mathNamespace },
      { tagName: 'mi', namespace: mathNamespace },
    ])
  })

  it('preserves namespace transitions through foreignObject', () => {
    const elements = parseElements(
      '<svg><foreignObject><div><svg><circle /></svg></div></foreignObject></svg>',
    )

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'svg', namespace: svgNamespace },
      { tagName: 'foreignObject', namespace: svgNamespace },
      { tagName: 'div', namespace: htmlNamespace },
      { tagName: 'svg', namespace: svgNamespace },
      { tagName: 'circle', namespace: svgNamespace },
    ])
  })

  it('normalizes explicit SVG prefixes', () => {
    const elements = parseElements('<svg:svg><svg:circle /></svg:svg>')

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'svg', namespace: svgNamespace },
      { tagName: 'circle', namespace: svgNamespace },
    ])
  })

  it('normalizes namespaced attributes without inheriting element namespaces', () => {
    const elements = parseElements(
      '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#icon" xml:lang="en" /></svg>',
    )

    expect(
      elements.flatMap((element) =>
        element.attrs.map((attribute) => normalizeAttributeName(attribute.name)),
      ),
    ).toEqual([
      { name: 'viewBox' },
      { name: 'xmlns', namespace: xmlnsNamespace },
      {
        name: 'xlink',
        prefix: 'xmlns',
        namespace: xmlnsNamespace,
      },
      {
        name: 'href',
        prefix: 'xlink',
        namespace: xlinkNamespace,
      },
      {
        name: 'lang',
        prefix: 'xml',
        namespace: xmlNamespace,
      },
    ])
  })

  it('preserves unknown qualified names without inventing namespace URIs', () => {
    const elements = parseElements('<custom:widget custom:attribute="value"></custom:widget>')

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'custom:widget' },
    ])

    expect(
      elements.flatMap((element) =>
        element.attrs.map((attribute) => normalizeAttributeName(attribute.name)),
      ),
    ).toEqual([{ name: 'attribute', prefix: 'custom' }])
  })

  it('does not independently resolve arbitrary namespace declarations', () => {
    const elements = parseElements('<div xmlns:custom="urn:example"><custom:widget /></div>')

    expect(elements.map((element) => normalizeElementName(element.name))).toEqual([
      { tagName: 'div', namespace: htmlNamespace },
      { tagName: 'custom:widget' },
    ])

    expect(
      elements.flatMap((element) =>
        element.attrs.map((attribute) => normalizeAttributeName(attribute.name)),
      ),
    ).toEqual([
      {
        name: 'custom',
        prefix: 'xmlns',
        namespace: xmlnsNamespace,
      },
    ])
  })

  it('preserves namespaced binding syntax for later classification', () => {
    const elements = parseElements(
      '<svg><use [attr.xlink:href]="icon" [attr.xml:lang]="language" /></svg>',
    )

    expect(
      elements.flatMap((element) =>
        element.attrs.map((attribute) => normalizeAttributeName(attribute.name)),
      ),
    ).toEqual([{ name: '[attr.xlink:href]' }, { name: '[attr.xml:lang]' }])
  })
})
