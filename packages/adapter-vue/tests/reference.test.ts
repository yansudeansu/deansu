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
    expect(result.classReferences.map(({ name }) => name)).toEqual(['card', 'active', 'label'])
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
    expect(result.classReferences.map(({ name }) => name)).toEqual(names)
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

  it('does not report dynamic class bindings as static references', () => {
    const result = analyzeTemplate(
      `<template><div class="card" :class="{ active: selected }" /><div v-bind:class="'label'" /></template>`,
    )

    expect(result.classReferences.map(({ name }) => name)).toEqual(['card'])
    expect(result.diagnostics).toEqual([])
  })

  it('does not extract classes from scripts, comments or text', () => {
    const result = analyzeTemplate(
      `<template><!-- <div class="hidden" /> -->class="text"<div class="visible" /></template>
<script setup>const markup = '<div class="script" />'</script>`,
    )

    expect(result.classReferences.map(({ name }) => name)).toEqual(['visible'])
    expect(result.diagnostics).toEqual([])
  })
})
