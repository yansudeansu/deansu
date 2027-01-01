import type { SourceDocument } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { collectClassPropertyWrites } from '../src/class-property-writes.js'
import { parseVueDocument } from '../src/parser.js'

function parseElement(attributes: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content: `<template><div ${attributes} /></template>`,
  }

  const result = parseVueDocument(document)
  const element = result.descriptor?.template?.ast?.children[0]

  if (element?.type !== NodeTypes.ELEMENT) {
    throw new Error('Expected an authored element')
  }

  return element
}

function collect(attributes: string) {
  return collectClassPropertyWrites(parseElement(attributes).props).map((write) => ({
    kind: write.kind,
    sources:
      write.kind === 'class'
        ? write.properties.map(({ loc }) => loc.source)
        : [write.kind === 'computed' ? write.directive.loc.source : write.property.loc.source],
  }))
}

describe('collectClassPropertyWrites', () => {
  it('returns no writes for an empty property group', () => {
    expect(collect('')).toEqual([])
  })

  it('ignores unrelated ordinary properties', () => {
    expect(collect('id="card" :title="title" @click="handler"')).toEqual([])
  })

  it('retains a static class property', () => {
    expect(collect('class="base"')).toEqual([{ kind: 'class', sources: ['class="base"'] }])
  })

  it('retains a direct class binding', () => {
    expect(collect(':class="active"')).toEqual([{ kind: 'class', sources: [':class="active"'] }])
  })

  it('consolidates static-name class contributions', () => {
    expect(collect('class="base" id="card" :class="active"')).toEqual([
      {
        kind: 'class',
        sources: ['class="base"', ':class="active"'],
      },
    ])
  })

  it('preserves reversed class contribution order', () => {
    expect(collect(':class="active" class="base"')).toEqual([
      {
        kind: 'class',
        sources: [':class="active"', 'class="base"'],
      },
    ])
  })

  it('consolidates classes before subsequent computed writes', () => {
    expect(collect('class="base" :[name]="value" :class="active"')).toEqual([
      {
        kind: 'class',
        sources: ['class="base"', ':class="active"'],
      },
      {
        kind: 'computed',
        sources: [':[name]="value"'],
      },
    ])
  })

  it('preserves computed writes before the first class property', () => {
    expect(collect(':[name]="value" class="base" :class="active"')).toEqual([
      {
        kind: 'computed',
        sources: [':[name]="value"'],
      },
      {
        kind: 'class',
        sources: ['class="base"', ':class="active"'],
      },
    ])
  })

  it('preserves multiple computed writes in authored order', () => {
    expect(collect(':[first]="one" class="base" :[second]="two"')).toEqual([
      { kind: 'computed', sources: [':[first]="one"'] },
      { kind: 'class', sources: ['class="base"'] },
      { kind: 'computed', sources: [':[second]="two"'] },
    ])
  })

  it('does not prematurely resolve computed literal names', () => {
    expect(collect(`:['class']="active"`)).toEqual([
      {
        kind: 'computed',
        sources: [`:['class']="active"`],
      },
    ])
  })

  it.each([
    ':class.prop="value"',
    ':class.attr="value"',
    ':className="value"',
    ':class-name.camel="value"',
    'CLASS="value"',
    'className="value"',
  ])('retains competing property %s', (property) => {
    expect(collect(property)).toEqual([{ kind: 'competing', sources: [property] }])
  })

  it('preserves modifiers on computed writes', () => {
    expect(collect(':[name].prop="value"')).toEqual([
      {
        kind: 'computed',
        sources: [':[name].prop="value"'],
      },
    ])
  })

  it.each([':class.camel="value"', ':class.unknown="value"', ':class', ':class.camel'])(
    'recognizes ordinary class binding %s',
    (property) => {
      expect(collect(property)).toEqual([{ kind: 'class', sources: [property] }])
    },
  )

  it('consolidates effective ordinary class names at their first position', () => {
    expect(collect(':class.camel="base" :[name]="value" :class.unknown="active"')).toEqual([
      {
        kind: 'class',
        sources: [':class.camel="base"', ':class.unknown="active"'],
      },
      {
        kind: 'computed',
        sources: [':[name]="value"'],
      },
    ])
  })

  it.each([
    ':title.attr="value"',
    ':title.prop="value"',
    ':data-state.camel="value"',
    ':title.unknown="value"',
  ])('ignores unrelated modified binding %s', (property) => {
    expect(collect(property)).toEqual([])
  })

  it.each([
    [`:['class']="value"`, 'class'],
    [`:['cl'+'ass']="value"`, 'class'],
    [`:['title']="value"`, 'title'],
    [`:['class-name'].camel="value"`, 'className'],
    [`:['class'].prop="value"`, '.class'],
    [`:['class'].attr="value"`, '^class'],
    [`:['class'].prop.attr="value"`, '^.class'],
    [`:['']="value"`, ''],
    [':[name]="value"', undefined],
    [':[name].prop="value"', undefined],
  ])('retains the effective computed name for %s', (property, name) => {
    const writes = collectClassPropertyWrites(parseElement(property).props)

    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({
      kind: 'computed',
      name,
    })
  })

  it.each([
    [':class.prop="value"', '.class'],
    [':class.attr="value"', '^class'],
    [':class.prop.attr="value"', '^.class'],
    [':class.attr.prop="value"', '^.class'],
    [':class-name.camel="value"', 'className'],
    [':class-name.camel.prop="value"', '.className'],
    ['CLASS="value"', 'CLASS'],
    ['className="value"', 'className'],
  ])('retains the effective competing name for %s', (property, name) => {
    const writes = collectClassPropertyWrites(parseElement(property).props)

    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({
      kind: 'competing',
      name,
    })
  })

  it('preserves computed class replacement after consolidated ordinary writes', () => {
    expect(collect(`class="base" :['class']="replacement" :class.camel="active"`)).toEqual([
      {
        kind: 'class',
        sources: ['class="base"', ':class.camel="active"'],
      },
      {
        kind: 'computed',
        sources: [`:['class']="replacement"`],
      },
    ])
  })

  it('preserves original class property identity', () => {
    const element = parseElement('class="base" :[name]="value" :class="active"')
    const writes = collectClassPropertyWrites(element.props)
    const first = writes[0]

    expect(first?.kind === 'class' && first.properties[0]).toBe(element.props[0])
    expect(first?.kind === 'class' && first.properties[1]).toBe(element.props[2])
  })
})
