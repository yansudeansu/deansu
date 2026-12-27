import type { SourceDocument } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { Namespaces } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { normalizeElements } from '../src/element.js'
import { parseVueDocument } from '../src/parser.js'
import { createVueSource } from '../src/source.js'

function normalizeTemplate(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  }

  const result = parseVueDocument(document)
  const ast = result.descriptor?.template?.ast

  if (!ast) {
    throw new Error('Expected a template AST')
  }

  return normalizeElements(ast.children, createVueSource(document))
}

describe('normalizeElements', () => {
  it('preserves component names and nested markup structure', () => {
    const elements = normalizeTemplate(
      '<template><MyCard><span>Hello</span></MyCard><AppFooter /></template>',
    )

    expect(elements).toHaveLength(2)
    expect(elements[0]).toMatchObject({
      origin: 'authored',
      tagName: 'MyCard',
      children: [
        {
          origin: 'authored',
          tagName: 'span',
          children: [],
        },
      ],
    })
    expect(elements[1]?.tagName).toBe('AppFooter')
  })

  it('preserves original element source locations', () => {
    const content = '<template>\r\n  <MyCard />\r\n</template>'
    const [element] = normalizeTemplate(content)

    expect(element).toMatchObject({
      location: {
        uri: 'file:///Example.vue',
        range: {
          start: { line: 1, column: 2, offset: 14 },
          end: { line: 1, column: 12, offset: 24 },
        },
      },
    })
  })

  it('preserves HTML, SVG and MathML namespaces', () => {
    const elements = normalizeTemplate(
      '<template><div /><svg><circle /></svg><math><mi>x</mi></math></template>',
    )

    expect(elements[0]?.namespace).toBe('http://www.w3.org/1999/xhtml')
    expect(elements[1]?.namespace).toBe('http://www.w3.org/2000/svg')
    expect(elements[1]?.children[0]?.namespace).toBe('http://www.w3.org/2000/svg')
    expect(elements[2]?.namespace).toBe('http://www.w3.org/1998/Math/MathML')
    expect(elements[2]?.children[0]?.namespace).toBe('http://www.w3.org/1998/Math/MathML')
  })

  it('preserves authored markup when the namespace is unknown', () => {
    const content = '<template><div class="card" /></template>'
    const document: SourceDocument = {
      uri: 'file:///Example.vue',
      languageId: 'vue',
      content,
    }

    const parsed = parseVueDocument(document)
    const element = parsed.descriptor?.template?.ast?.children[0]

    if (element?.type !== NodeTypes.ELEMENT) {
      throw new Error('Expected an authored element')
    }

    const [normalized] = normalizeElements(
      [{ ...element, ns: 999 as Namespaces }],
      createVueSource(document),
    )

    expect(normalized).toMatchObject({
      origin: 'authored',
      tagName: 'div',
      attributes: [{ name: 'class', value: 'card' }],
      children: [],
      location: {
        uri: document.uri,
        range: {
          start: { offset: element.loc.start.offset },
          end: { offset: element.loc.end.offset },
        },
      },
    })
    expect(normalized).not.toHaveProperty('namespace')
  })

  it('excludes text, comments and interpolations from markup elements', () => {
    const elements = normalizeTemplate(
      '<template>Hello<!-- comment -->{{ message }}<span /></template>',
    )

    expect(elements).toHaveLength(1)
    expect(elements[0]?.tagName).toBe('span')
  })

  it('preserves static attributes without treating directives as static values', () => {
    const [element] = normalizeTemplate(
      '<template><MyCard class="card" disabled :class="classes" @click="select" v-if="visible" /></template>',
    )

    expect(element?.attributes).toHaveLength(2)
    expect(element?.attributes).toMatchObject([
      { name: 'class', value: 'card' },
      { name: 'disabled', value: '' },
    ])
    expect(element?.attributes[1]).not.toHaveProperty('valueLocation')
  })

  it.each([
    ['class="card"', 'card', 'card'],
    ["class='card'", 'card', 'card'],
    ['class=card', 'card', 'card'],
    ['class=""', '', ''],
    ['class="card&#32;active"', 'card active', 'card&#32;active'],
    ['class="caf&#233;"', 'café', 'caf&#233;'],
    ['class="one\r\ntwo"', 'one two', 'one\r\ntwo'],
  ])('preserves decoded values and authored ranges for %s', (attributeSource, value, rawValue) => {
    const content = `<template><div ${attributeSource} /></template>`
    const [element] = normalizeTemplate(content)
    const attribute = element?.attributes[0]

    expect(attribute).toMatchObject({
      name: 'class',
      value,
    })

    if (!attribute?.location || !attribute.nameLocation || !attribute.valueLocation) {
      throw new Error('Expected attribute source locations')
    }

    const readLocation = (location: typeof attribute.location) =>
      content.slice(location.range.start.offset, location.range.end.offset)

    expect(readLocation(attribute.location)).toBe(attributeSource)
    expect(readLocation(attribute.nameLocation)).toBe('class')
    expect(readLocation(attribute.valueLocation)).toBe(rawValue)
  })

  it.each([
    [':class="classes"', 'class', 'classes'],
    ['v-bind:class="classes"', 'class', 'classes'],
    [':class', 'class', 'class'],
    ['v-bind:class', 'class', 'class'],
    [':class=""', 'class', ''],
    [':class="  classes  "', 'class', '  classes  '],
    [':class="c&#97;rd"', 'class', 'c&#97;rd'],
    [':class.prop="classes"', 'class', 'classes'],
    [':class.attr="classes"', 'class', 'classes'],
    [':id="identifier"', 'id', 'identifier'],
    [':style="styles"', 'style', 'styles'],
    [':data-state="state"', 'data-state', 'state'],
    [':aria-hidden="hidden"', 'aria-hidden', 'hidden'],
  ])('preserves authored dynamic attributes for %s', (binding, name, expression) => {
    const content = `<template><div ${binding} /></template>`
    const [element] = normalizeTemplate(content)
    const attribute = element?.dynamicAttributes?.[0]

    expect(element?.attributes).toEqual([])
    expect(element?.dynamicAttributes).toHaveLength(1)
    expect(attribute).toMatchObject({
      kind: 'expression',
      name,
      expression,
    })

    if (attribute?.kind !== 'expression') {
      throw new Error('Expected a named dynamic attribute')
    }

    const readLocation = (location: typeof attribute.location) =>
      content.slice(location.range.start.offset, location.range.end.offset)

    expect(readLocation(attribute.location)).toBe(binding)
    expect(readLocation(attribute.nameLocation)).toBe(name)
    expect(readLocation(attribute.expressionLocation)).toBe(expression)
  })

  it('preserves authored attribute object bindings', () => {
    const content = '<template><div class="card" v-bind="attributes" /></template>'
    const [element] = normalizeTemplate(content)
    const attribute = element?.dynamicAttributes?.[0]

    expect(element?.attributes).toMatchObject([{ name: 'class', value: 'card' }])
    expect(element?.dynamicAttributes).toHaveLength(1)
    expect(attribute).toMatchObject({
      kind: 'spread',
      expression: 'attributes',
    })

    if (attribute?.kind !== 'spread') {
      throw new Error('Expected an attribute spread')
    }

    expect(
      content.slice(attribute.location.range.start.offset, attribute.location.range.end.offset),
    ).toBe('v-bind="attributes"')
    expect(
      content.slice(
        attribute.expressionLocation.range.start.offset,
        attribute.expressionLocation.range.end.offset,
      ),
    ).toBe('attributes')
  })

  it.each([
    ':[name]="value"',
    'v-bind',
    ':data-state',
    ':data-state.camel="state"',
    '@click="select"',
    'v-if="visible"',
    'v-pre :class="classes"',
  ])('does not misrepresent unsupported bindings for %s', (binding) => {
    const [element] = normalizeTemplate(`<template><div ${binding} /></template>`)

    expect(element).not.toHaveProperty('dynamicAttributes')
  })

  it('preserves dynamic attributes in authored order', () => {
    const [element] = normalizeTemplate(
      '<template><div :id="identifier" v-bind="attributes" :class="classes" /></template>',
    )

    expect(element?.dynamicAttributes).toMatchObject([
      { kind: 'expression', name: 'id', expression: 'identifier' },
      { kind: 'spread', expression: 'attributes' },
      { kind: 'expression', name: 'class', expression: 'classes' },
    ])
  })

  it('supports empty templates', () => {
    expect(normalizeTemplate('<template></template>')).toEqual([])
  })
})
