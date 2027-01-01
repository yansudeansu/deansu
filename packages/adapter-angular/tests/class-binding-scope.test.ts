import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { resolveClassBindingScope } from '../src/class-binding-scope.js'
import { resolveComponentMetadata } from '../src/component-metadata.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

function analyze(properties: string, moduleSource = '') {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: `
import { Component } from '@angular/core'
${moduleSource}

@Component({ ${properties} })
class CardComponent {}
`,
  }

  const parsed = parseAngularDocument(document)

  expect(parsed.diagnostics).toEqual([])

  if (!parsed.ast) {
    throw new Error('Expected a parsed TypeScript document')
  }

  const source = createAngularSource(document)
  const components = discoverComponents(parsed.ast, source)

  expect(components).toHaveLength(1)

  const component = components[0]

  if (!component) {
    throw new Error('Expected an Angular component declaration')
  }

  const { metadata, diagnostics } = resolveComponentMetadata(component, source)

  expect(diagnostics).toEqual([])

  if (!metadata) {
    throw new Error('Expected a resolved metadata object')
  }

  return resolveClassBindingScope(metadata, component.imports)
}

describe('Angular class binding compilation scope', () => {
  it.each([
    ["import { NgClass } from '@angular/common'", 'NgClass'],
    ["import { NgClass as Classes } from '@angular/common'", 'Classes'],
    ["import * as common from '@angular/common'", 'common.NgClass'],
    ["import { 'NgClass' as Classes } from '@angular/common'", 'Classes'],
    ["import { NgClass, CommonModule } from '@angular/common'", 'NgClass'],
  ])('establishes explicit NgClass availability: %s', (moduleSource, entry) => {
    expect(analyze('standalone: true, imports: [' + entry + ']', moduleSource)).toBe('ng-class')
  })

  it.each([
    ["import type { NgClass } from '@angular/common'", 'NgClass'],
    ["import { type NgClass } from '@angular/common'", 'NgClass'],
    ["import type * as common from '@angular/common'", 'common.NgClass'],
    ["import { NgClass } from '@angular/core'", 'NgClass'],
    ["import { NgClass } from './local'", 'NgClass'],
    ["import NgClass from '@angular/common'", 'NgClass'],
    ["import * as common from '@angular/core'", 'common.NgClass'],
    ["import * as common from '@angular/common'", "common['NgClass']"],
    ["import * as common from '@angular/common'", 'common.OtherDirective'],
    ["import { NgClass } from '@angular/common'", 'NgClass, OtherDirective'],
    ["import { NgClass } from '@angular/common'", 'NgClass, NgClass'],
    ["import { NgClass } from '@angular/common'", '[NgClass]'],
    ["import { NgClass } from '@angular/common'", '...NgClass'],
    ['const NgClass = OtherDirective', 'NgClass'],
  ])('preserves unresolved directive identity: %s (%s)', (moduleSource, entry) => {
    expect(analyze('standalone: true, imports: [' + entry + ']', moduleSource)).toBe('unknown')
  })

  it.each([
    'standalone: false, imports: [NgClass]',
    'imports: [NgClass]',
    'standalone: true, imports: [NgClass], hostDirectives: [OtherDirective]',
    'standalone: true, imports: [NgClass], ...shared',
  ])('retains compilation-scope restrictions: %s', (properties) => {
    expect(analyze(properties, "import { NgClass } from '@angular/common'")).toBe('unknown')
  })

  it.each([
    'standalone: true',
    'standalone: true, imports: []',
    'standalone: true, hostDirectives: []',
    'standalone: true, imports: [], hostDirectives: []',
    "'standalone': true, 'imports': []",
    "['standalone']: true, ['imports']: []",
    "standalone: true, selector: 'app-card'",
    "standalone: true, template: '<div></div>'",
    '...shared, standalone: true, imports: [], hostDirectives: []',
  ])('establishes a bounded native scope: %s', (properties) => {
    expect(analyze(properties)).toBe('native')
  })

  it.each([
    '',
    'imports: []',
    'standalone: false',
    'standalone: false, imports: []',
    'standalone: enabled',
    'standalone: 1',
    "standalone: 'true'",
    'standalone: true, standalone: true',
    'standalone: true, standalone: false',
    'standalone: true, imports: [NgClass]',
    'standalone: true, imports: [CommonModule]',
    'standalone: true, imports: [OtherComponent]',
    'standalone: true, imports: [[], []]',
    'standalone: true, imports: [...directives]',
    'standalone: true, imports: shared',
    'standalone: true, imports: getImports()',
    'standalone: true, imports: null',
    'standalone: true, imports: undefined',
    'standalone: true, imports: [,]',
    'standalone: true, imports: [], imports: []',
    'standalone: true, hostDirectives: [OtherDirective]',
    'standalone: true, hostDirectives: shared',
    'standalone: true, hostDirectives: [...directives]',
    'standalone: true, hostDirectives: [], hostDirectives: []',
    'standalone: true, ...shared',
    '...shared, standalone: true',
    '...shared, standalone: true, imports: []',
    'standalone: true, imports: [], hostDirectives: [], ...shared',
    'standalone: true, [key]: value',
    'standalone: true, get imports() { return [] }',
    'standalone: true, get hostDirectives() { return [] }',
  ])('preserves uncertainty: %s', (properties) => {
    expect(analyze(properties)).toBe('unknown')
  })
})
