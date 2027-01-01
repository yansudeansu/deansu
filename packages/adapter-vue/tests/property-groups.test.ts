import type { SourceDocument } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { parseVueDocument } from '../src/parser.js'
import { collectPropertyGroups } from '../src/property-groups.js'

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
  return collectPropertyGroups(parseElement(attributes)).map((group) =>
    group.kind === 'properties'
      ? {
          kind: group.kind,
          sources: group.properties.map(({ loc }) => loc.source),
        }
      : {
          kind: group.kind,
          sources: [group.directive.loc.source],
        },
  )
}

describe('collectPropertyGroups', () => {
  it('does not create empty groups', () => {
    expect(collect('')).toEqual([])
  })

  it('retains ordinary properties in authored order', () => {
    expect(collect('class="base" id="card" :class="active"')).toEqual([
      {
        kind: 'properties',
        sources: ['class="base"', 'id="card"', ':class="active"'],
      },
    ])
  })

  it('retains computed property names within ordinary groups', () => {
    expect(collect('class="base" :[name]="value" :class="active"')).toEqual([
      {
        kind: 'properties',
        sources: ['class="base"', ':[name]="value"', ':class="active"'],
      },
    ])
  })

  it('separates object-wide bindings from ordinary properties', () => {
    expect(collect('class="base" v-bind="attrs" :class="active"')).toEqual([
      { kind: 'properties', sources: ['class="base"'] },
      { kind: 'binding', sources: ['v-bind="attrs"'] },
      { kind: 'properties', sources: [':class="active"'] },
    ])
  })

  it('supports a single object-wide binding', () => {
    expect(collect('v-bind="attrs"')).toEqual([{ kind: 'binding', sources: ['v-bind="attrs"'] }])
  })

  it('preserves bindings before ordinary properties', () => {
    expect(collect('v-bind="attrs" class="base"')).toEqual([
      { kind: 'binding', sources: ['v-bind="attrs"'] },
      { kind: 'properties', sources: ['class="base"'] },
    ])
  })

  it('preserves bindings after ordinary properties', () => {
    expect(collect('class="base" v-bind="attrs"')).toEqual([
      { kind: 'properties', sources: ['class="base"'] },
      { kind: 'binding', sources: ['v-bind="attrs"'] },
    ])
  })

  it('separates object-wide event bindings', () => {
    expect(collect('class="base" v-on="listeners" :class="active"')).toEqual([
      { kind: 'properties', sources: ['class="base"'] },
      { kind: 'events', sources: ['v-on="listeners"'] },
      { kind: 'properties', sources: [':class="active"'] },
    ])
  })

  it('separates dynamic event names', () => {
    expect(collect('class="base" @[event]="handler" :class="active"')).toEqual([
      { kind: 'properties', sources: ['class="base"'] },
      { kind: 'events', sources: ['@[event]="handler"'] },
      { kind: 'properties', sources: [':class="active"'] },
    ])
  })

  it('retains static event names within ordinary groups', () => {
    expect(collect('class="base" @click="handler" :class="active"')).toEqual([
      {
        kind: 'properties',
        sources: ['class="base"', '@click="handler"', ':class="active"'],
      },
    ])
  })

  it('does not introduce empty groups between consecutive bindings', () => {
    expect(collect('v-bind="attrs" v-on="listeners"')).toEqual([
      { kind: 'binding', sources: ['v-bind="attrs"'] },
      { kind: 'events', sources: ['v-on="listeners"'] },
    ])
  })

  it('does not treat structural directives as property writes', () => {
    expect(collect('class="base" v-if="visible" :class="active"')).toEqual([
      {
        kind: 'properties',
        sources: ['class="base"', ':class="active"'],
      },
    ])
  })

  it('does not treat runtime directives as ordinary property writes', () => {
    expect(collect('class="base" v-custom="value" :class="active"')).toEqual([
      {
        kind: 'properties',
        sources: ['class="base"', ':class="active"'],
      },
    ])
  })

  it('retains binding modifiers for subsequent interpretation', () => {
    expect(collect(':class.prop="value" :class-name.camel="other"')).toEqual([
      {
        kind: 'properties',
        sources: [':class.prop="value"', ':class-name.camel="other"'],
      },
    ])
  })

  it('preserves original property node identity', () => {
    const element = parseElement('class="base" v-bind="attrs" :class="active"')
    const groups = collectPropertyGroups(element)

    expect(groups[0]?.kind === 'properties' && groups[0].properties[0]).toBe(element.props[0])
    expect(groups[1]?.kind === 'binding' && groups[1].directive).toBe(element.props[1])
    expect(groups[2]?.kind === 'properties' && groups[2].properties[0]).toBe(element.props[2])
  })
})
