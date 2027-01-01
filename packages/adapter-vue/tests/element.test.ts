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

  it.each([
    [':[name]="value"', 'name', '[name]', 'value'],
    ['v-bind:[attributeName]="identifier"', 'attributeName', '[attributeName]', 'identifier'],
    [':[name].camel="value"', 'name', '[name]', 'value'],
  ])('preserves dynamic attribute names for %s', (binding, nameExpression, rawName, expression) => {
    const content = `<template><div ${binding} /></template>`
    const [element] = normalizeTemplate(content)
    const attribute = element?.dynamicAttributes?.[0]

    expect(element?.attributes).toEqual([])
    expect(element?.dynamicAttributes).toHaveLength(1)
    expect(attribute).toMatchObject({
      kind: 'dynamic-name',
      nameExpression,
      expression,
    })

    if (attribute?.kind !== 'dynamic-name') {
      throw new Error('Expected a dynamic attribute name')
    }

    const readLocation = (location: typeof attribute.location) =>
      content.slice(location.range.start.offset, location.range.end.offset)

    expect(readLocation(attribute.location)).toBe(binding)
    expect(readLocation(attribute.nameLocation)).toBe(rawName)
    expect(readLocation(attribute.expressionLocation)).toBe(expression)
  })

  it('preserves dynamic names alongside static and named dynamic attributes', () => {
    const [element] = normalizeTemplate(
      '<template><div class="card" :[name]="value" :id="identifier" /></template>',
    )

    expect(element?.attributes).toMatchObject([{ name: 'class', value: 'card' }])
    expect(element?.dynamicAttributes).toMatchObject([
      { kind: 'dynamic-name', nameExpression: 'name', expression: 'value' },
      { kind: 'expression', name: 'id', expression: 'identifier' },
    ])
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

  describe('class membership evidence', () => {
    it.each([
      ['<div />', [], [], true],
      ['<div class="card active" />', ['card', 'active'], [], true],
      ['<div class="card&#45;active" />', ['card-active'], [], true],
      ['<div :class="\'card\'" />', ['card'], [], true],
      ['<div class="card" :class="{ active: visible }" />', ['card'], ['active'], true],
      ['<div class="card" :class="classes" />', ['card'], [], false],
      ['<div class="card" v-bind="{ class: \'active\' }" />', ['card', 'active'], [], true],
      ['<div class="card" :[\'class\']="\'active\'" />', ['active'], [], true],
      ['<div class="card" v-bind="{ \'^.class\': value }" />', [], ['card'], false],
      ['<div class="card" :class.prop.attr="value" />', [], ['card'], false],
      ['<div class="card" v-custom />', [], ['card'], false],
      ['<div class="card" v-show="visible" />', ['card'], [], true],
      ['<div class="card" v-if="visible" />', ['card'], [], true],
      ['<div class="card" v-for="item in items" />', ['card'], [], true],
      ['<div v-pre :class="classes" />', [], [], true],
      ['<svg class="card" />', ['card'], [], true],
      ['<math class="card" />', ['card'], [], true],
      ['<MyCard class="card" />', [], [], false],
      ['<my-card class="card" />', [], [], false],
      ['<component :is="target" class="card" />', [], [], false],
      ['<slot class="card" />', [], [], false],
      ['<template v-if="visible" class="card"><div /></template>', [], [], false],
    ])('preserves contextual class evidence for %s', (markup, established, possible, complete) => {
      const [element] = normalizeTemplate(`<template>${markup}</template>`)

      expect(element?.structure).toBe('template')
      expect(element?.classEvidence).toEqual({
        established,
        possible,
        complete,
      })
    })

    it('preserves independent membership evidence on nested elements', () => {
      const [element] = normalizeTemplate(
        '<template><MyCard class="wrapper">' +
          '<span class="label" :class="{ active: visible }" />' +
          '</MyCard></template>',
      )

      expect(element?.classEvidence).toEqual({
        established: [],
        possible: [],
        complete: false,
      })

      expect(element?.children[0]?.classEvidence).toEqual({
        established: ['label'],
        possible: ['active'],
        complete: true,
      })
      expect(element?.children[0]?.structure).toBe('template')
    })
  })

  it('supports empty templates', () => {
    expect(normalizeTemplate('<template></template>')).toEqual([])
  })
})

describe('normalized element identity', () => {
  it('distinguishes native elements from component references', () => {
    const elements = normalizeTemplate(
      '<template><div /><MyCard /><svg><circle /></svg></template>',
    )

    expect(elements).toMatchObject([
      { tagName: 'div', identity: 'native' },
      { tagName: 'MyCard', identity: 'component' },
      {
        tagName: 'svg',
        identity: 'native',
        children: [{ tagName: 'circle', identity: 'native' }],
      },
    ])
  })
})

describe('template structural evidence', () => {
  it.each([
    ['<div />', 'established', 'single'],
    ['<div v-if="active" />', 'conditional', 'single'],
    ['<div v-for="item in items" />', 'conditional', 'repeated'],
    ['<div v-show="active" />', 'established', 'single'],
    ['<MyCard />', 'unknown', 'unknown'],
    ['<div v-custom />', 'unknown', 'unknown'],
  ] as const)('preserves structural evidence for %s', (markup, presence, multiplicity) => {
    const [target] = normalizeTemplate('<template>' + markup + '</template>')

    expect(target?.structuralEvidence).toEqual({
      presence,
      multiplicity,
      parent: 'unknown',
      children: presence === 'unknown' ? 'unknown' : 'established',
    })
  })

  it('propagates repeated contexts to descendants', () => {
    const [target] = normalizeTemplate(
      '<template><section v-for="item in items"><div /></section></template>',
    )

    expect(target?.children[0]?.structuralEvidence).toMatchObject({
      presence: 'conditional',
      multiplicity: 'repeated',
    })
  })

  it('preserves uncertainty across component boundaries', () => {
    const [target] = normalizeTemplate('<template><MyCard><div /></MyCard></template>')

    expect(target?.children[0]?.structuralEvidence?.presence).toBe('unknown')
  })
})

describe('native structural relationships', () => {
  function elements(markup: string) {
    return normalizeTemplate('<template>' + markup + '</template>')
  }

  it('establishes direct native parent relationships', () => {
    const [parent] = elements('<div><span /><p /></div>')

    expect(parent?.structuralEvidence?.children).toBe('established')
    expect(parent?.children).toHaveLength(2)
    expect(parent?.children[0]?.structuralEvidence?.parent).toBe('established')
    expect(parent?.children[1]?.structuralEvidence?.parent).toBe('established')
  })

  it('establishes empty native child sequences', () => {
    const [parent] = elements('<div />')

    expect(parent?.structuralEvidence?.children).toBe('established')
    expect(parent?.children).toHaveLength(0)
  })

  it('does not establish children across component boundaries', () => {
    const [parent] = elements('<div><MyCard /></div>')

    expect(parent?.structuralEvidence?.children).toBe('unknown')
    expect(parent?.children[0]?.structuralEvidence?.parent).toBe('unknown')
  })

  it('preserves uncertainty for dynamically supplied content', () => {
    const [parent] = elements('<div v-html="content"><span /></div>')

    expect(parent?.structuralEvidence?.children).toBe('unknown')
  })

  it('preserves conditional child presence', () => {
    const [parent] = elements('<div><span v-if="active" /></div>')

    expect(parent?.children[0]?.structuralEvidence?.presence).toBe('conditional')
  })
})
