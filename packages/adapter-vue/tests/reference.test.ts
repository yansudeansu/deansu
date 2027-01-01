import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { normalizeElements } from '../src/element.js'
import { parseVueDocument } from '../src/parser.js'
import { extractClassReferences } from '../src/reference.js'
import { createVueSource } from '../src/source.js'

function analyzeTemplate(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  }

  const source = createVueSource(document)
  const { descriptor } = parseVueDocument(document)
  const ast = descriptor?.template?.ast

  if (!ast) {
    throw new Error('Expected a template AST')
  }

  return extractClassReferences(normalizeElements(ast.children, source), source)
}

describe('extractClassReferences', () => {
  it('extracts static classes from nested elements and components', () => {
    const result = analyzeTemplate(
      '<template><MyCard class="card active"><span class="label" /></MyCard></template>',
    )

    expect(result.diagnostics).toEqual([])
    expect(
      result.classReferences.map((reference) =>
        reference.kind === 'unresolved' ? undefined : reference.name,
      ),
    ).toEqual(['card', 'active', 'label'])
    expect(result.classReferences.every(({ kind }) => kind === 'static')).toBe(true)
  })

  it.each([
    ['card active', ['card', 'active'], ['card', 'active']],
    ['  card   active  ', ['card', 'active'], ['card', 'active']],
    ['card\r\nactive', ['card', 'active'], ['card', 'active']],
    ['card\tactive', ['card', 'active'], ['card', 'active']],
    ['card&#32;active', ['card', 'active'], ['card', 'active']],
    ['caf&#233;', ['café'], ['caf&#233;']],
    ['one&nbsp;two', ['one\u00a0two'], ['one&nbsp;two']],
    ['&#x1F3A8;', ['🎨'], ['&#x1F3A8;']],
    ['card card', ['card', 'card'], ['card', 'card']],
  ])('preserves class names and original source ranges for %s', (rawValue, names, rawNames) => {
    const content = `<template><div class="${rawValue}" /></template>`
    const result = analyzeTemplate(content)

    expect(result.diagnostics).toEqual([])
    expect(
      result.classReferences.map((reference) =>
        reference.kind === 'unresolved' ? undefined : reference.name,
      ),
    ).toEqual(names)
    expect(
      result.classReferences.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(rawNames)
  })

  it('preserves distinct locations for repeated class references', () => {
    const result = analyzeTemplate('<template><div class="card card" /></template>')

    expect(result.classReferences.map(({ location }) => location.range.start.offset)).toEqual([
      22, 27,
    ])
  })

  it('ignores empty and valueless class attributes', () => {
    const result = analyzeTemplate(
      '<template><div class /><div class="" /><div class="   " /></template>',
    )

    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('distinguishes static and possible class binding references', () => {
    const result = analyzeTemplate(
      `<template><div class="card" :class="{ active: selected }" /><div v-bind:class="'label'" /></template>`,
    )

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'possible', name: 'active' },
      { kind: 'static', name: 'label' },
    ])
    expect(result.diagnostics).toEqual([])
  })

  it('preserves mixed class findings in authored order', () => {
    const content = `<template><div class="surface" :class="['c&#97;r\\u0064', classes, { active: selected }]" /></template>`
    const result = analyzeTemplate(content)

    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'surface' },
      { kind: 'static', name: 'card' },
      { kind: 'unresolved', expression: 'classes' },
      { kind: 'possible', name: 'active' },
    ])
    expect(
      result.classReferences.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['surface', 'c&#97;r\\u0064', 'classes', 'active'])
  })

  it('preserves unresolved shorthand class bindings', () => {
    const result = analyzeTemplate('<template><div :class /></template>')

    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toMatchObject([{ kind: 'unresolved', expression: 'class' }])
  })

  it('preserves static findings alongside malformed class expressions', () => {
    const result = analyzeTemplate('<template><div class="card" :class="selected ?" /></template>')

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'unresolved', expression: 'selected ?' },
    ])
    expect(result.diagnostics).toMatchObject([
      { code: 'vue-class-expression-invalid', severity: 'warning' },
    ])
    expect(result.diagnostics[0]?.location).toEqual(result.classReferences[1]?.location)
  })

  it('ignores empty class bindings', () => {
    const result = analyzeTemplate('<template><div :class="" /><div :class="   " /></template>')

    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('does not interpret unrelated dynamic attributes as class bindings', () => {
    const result = analyzeTemplate(
      `<template><div :id="'card'" :style="'active'" v-bind="attributes" /></template>`,
    )

    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    ["{ class: 'card' }", [['static', 'card']]],
    ["{ 'class': 'card' }", [['static', 'card']]],
    ["{ class: 'card', id: identifier }", [['static', 'card']]],
    [
      "{ class: ['card', { active: selected }] }",
      [
        ['static', 'card'],
        ['possible', 'active'],
      ],
    ],
    ['{ class: classes }', [['unresolved', 'classes']]],
    ["{ class: 'card', class: 'label' }", [['static', 'label']]],
    ["{ class: 'card', 'class': false }", []],
    ["{ class: 'card', ...attributes }", [['possible', 'card']]],
    ["{ ...attributes, class: 'card' }", [['static', 'card']]],
    ["{ class: 'card', [name]: value }", [['possible', 'card']]],
    ["{ [name]: value, class: 'card' }", [['static', 'card']]],
    ["{ class: 'card', ...attributes, class: 'label' }", [['static', 'label']]],
    ["{ class: 'card', class() {} }", []],
    ["{ ['class']: 'card' }", [['static', 'card']]],
    ["{ ['cl' + 'ass']: 'card' }", [['static', 'card']]],
    ["{ class: 'old', ['class']: 'card' }", [['static', 'card']]],
    ["{ class: 'card', ['id']: value }", [['static', 'card']]],
    ["{ ...{ class: 'card' } }", [['static', 'card']]],
    ["{ ...{ ...{ class: 'card' } } }", [['static', 'card']]],
    ["{ class: 'old', ...{ class: 'card' } }", [['static', 'card']]],
    ["{ ...{ class: 'old' }, class: 'card' }", [['static', 'card']]],
    ["{ ...{ class: 'card', ...attributes } }", [['possible', 'card']]],
    ["({ class: 'card' } as object)", [['static', 'card']]],
    ["({ class: 'card' })!", [['static', 'card']]],
    ["{ class: 'card', other() {} }", [['static', 'card']]],
    ["{ class: 'card', [key]() {} }", [['possible', 'card']]],
    ["{ class: 'card', ['class']() {} }", []],
    ["{ class: 'card', get class() { return value } }", []],
    ["{ class() {}, class: 'card' }", [['static', 'card']]],
    ['{ class: false }', []],
    ['{ class: 0 }', []],
    ["{ id: 'card', title: 'active' }", []],
    ["{ style: { color: 'red' } }", []],
    ['attributes', []],
    ['getAttributes()', []],
    ['{}', []],
    ['{', []],
  ])('extracts recognizable class values from v-bind=%s', (expression, expected) => {
    const result = analyzeTemplate(`<template><div v-bind="${expression}" /></template>`)

    expect(
      result.classReferences.map((reference) => [
        reference.kind,
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      ]),
    ).toEqual(expected)
    expect(result.diagnostics).toEqual([])
  })

  it('preserves authored class locations inside attribute objects', () => {
    const content = `<template><div v-bind="{ class: ['c&#97;r\\u0064', { active: selected }] }" /></template>`
    const result = analyzeTemplate(content)

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'possible', name: 'active' },
    ])
    expect(
      result.classReferences.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['c&#97;r\\u0064', 'active'])
  })

  it('preserves source ranges through nested attribute-object spreads', () => {
    const content = `<template><div v-bind="{ class: 'old', ...{ ['cl' + 'ass']: ['c&#97;r\\u0064', { active: selected }] } }" /></template>`
    const result = analyzeTemplate(content)

    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'possible', name: 'active' },
    ])
    expect(
      result.classReferences.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['c&#97;r\\u0064', 'active'])
  })

  it('preserves source ranges through transparent TypeScript wrappers', () => {
    const content = `<template><div v-bind="({ class: 'card' } as object)" /></template>`
    const result = analyzeTemplate(content)

    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(
      result.classReferences.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['card'])
  })

  it('combines authored class attributes and object-wide bindings', () => {
    const result = analyzeTemplate(
      `<template><div class="surface" v-bind="{ class: 'card' }" :class="{ active: selected }" /></template>`,
    )

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'surface' },
      { kind: 'static', name: 'card' },
      { kind: 'possible', name: 'active' },
    ])
  })

  it('preserves long-form shorthand class bindings', () => {
    const result = analyzeTemplate('<template><div v-bind:class /></template>')

    expect(result.classReferences).toMatchObject([{ kind: 'unresolved', expression: 'class' }])
    expect(result.diagnostics).toEqual([])
  })

  it('distinguishes shorthand from an invalid explicit expression', () => {
    const result = analyzeTemplate('<template><div :class="class" /></template>')

    expect(result.classReferences).toMatchObject([{ kind: 'unresolved', expression: 'class' }])
    expect(result.diagnostics).toMatchObject([
      { code: 'vue-class-expression-invalid', severity: 'warning' },
    ])
  })

  it('ignores numeric attribute keys without losing recognizable classes', () => {
    const result = analyzeTemplate(
      `<template><div v-bind="{ 123: 'ignored', class: 'card' }" /></template>`,
    )

    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(result.diagnostics).toEqual([])
  })

  it('preserves mixed class certainty when attribute spreads may override classes', () => {
    const result = analyzeTemplate(
      `<template><div v-bind="{ class: ['card', { active: selected }, classes], ...attributes }" /></template>`,
    )

    expect(result.classReferences).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'active' },
      { kind: 'unresolved', expression: 'classes' },
    ])
    expect(result.diagnostics).toEqual([])
  })

  it('does not extract classes from scripts, comments or text', () => {
    const result = analyzeTemplate(
      `<template><!-- <div class="hidden" /> -->class="text"<div class="visible" /></template>
<script setup>const markup = '<div class="script" />'</script>`,
    )

    expect(
      result.classReferences.map((reference) =>
        reference.kind === 'unresolved' ? undefined : reference.name,
      ),
    ).toEqual(['visible'])
    expect(result.diagnostics).toEqual([])
  })
})
