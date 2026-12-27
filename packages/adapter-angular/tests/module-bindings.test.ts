import { describe, expect, it } from 'vitest'
import { findConflictingModuleBindings } from '../src/module-bindings.js'
import { parseAngularDocument } from '../src/parser.js'

function findConflicts(content: string): string[] {
  const result = parseAngularDocument({
    uri: 'file:///bindings.ts',
    languageId: 'typescript',
    content,
  })

  if (!result.ast) {
    throw new Error('Expected a parsed document: ' + JSON.stringify(result.diagnostics))
  }

  return [...findConflictingModuleBindings(result.ast)].sort()
}

describe('Module binding conflict detection', () => {
  it('does not report conflicts for independent bindings', () => {
    expect(
      findConflicts(`
import { Component } from '@angular/core'
import * as ng from '@angular/core'

const value = 1
function factory() {}
class CardComponent {}
`),
    ).toEqual([])
  })

  it.each([
    "import { Component } from './decorators'",
    "import Component from './decorators'",
    "import * as Component from './decorators'",
    'const Component = customDecorator',
    'let Component = customDecorator',
    'var Component = customDecorator',
    'const { decorator: Component } = decorators',
    'const [Component] = decorators',
    'function Component() {}',
    'class Component {}',
    'export const Component = customDecorator',
    'export default class Component {}',
    'enum Component { Example }',
    'namespace Component {}',
  ])('detects a conflicting binding: %s', (declaration) => {
    expect(findConflicts("import { Component } from '@angular/core'\n" + declaration)).toEqual([
      'Component',
    ])
  })

  it('detects conflicting namespace imports', () => {
    expect(
      findConflicts(`
import * as ng from '@angular/core'
const ng = customDecorators
`),
    ).toEqual(['ng'])
  })

  it('detects conflicts independently of declaration order', () => {
    expect(
      findConflicts(`
const Component = customDecorator
import { Component } from '@angular/core'
`),
    ).toEqual(['Component'])
  })

  it('reports each conflicting name once', () => {
    expect(
      findConflicts(`
const first = 1
const first = 2
const first = 3

const second = 1
const second = 2
`),
    ).toEqual(['first', 'second'])
  })

  it.each([
    'type Component = unknown',
    'interface Component {}',
    "import type { Component } from './types'",
    "import { type Component } from './types'",
    "import type * as Component from './types'",
    'function factory(Component: unknown) {}',
    'function factory() { const Component = 1 }',
    'function factory() { var Component = 1 }',
    'if (enabled) { const Component = 1 }',
    'if (enabled) { let Component = 1 }',
    'class Example { Component = 1 }',
    'class Example { method(Component: unknown) {} }',
    'const value = { Component: 1 }',
    'export { Component }',
  ])('ignores non-conflicting declarations: %s', (declaration) => {
    expect(findConflicts("import { Component } from '@angular/core'\n" + declaration)).toEqual([])
  })
})

describe('Module-scoped var binding detection', () => {
  it.each([
    '{ var Component = 1 }',
    'if (enabled) { var Component = 1 }',
    'for (var Component = 0; enabled; Component++) {}',
    'for (var Component in values) {}',
    'for (var Component of values) {}',
    'while (enabled) { var Component = 1 }',
    'do { var Component = 1 } while (enabled)',
    'switch (value) { case 1: var Component = 1; break }',
    'try { var Component = 1 } catch {}',
    'try {} catch { var Component = 1 }',
    'try {} finally { var Component = 1 }',
    'label: { var Component = 1 }',
    'export var Component = 1',
  ])('detects module-scoped var: %s', (declaration) => {
    expect(findConflicts("import { Component } from '@angular/core'\n" + declaration)).toEqual([
      'Component',
    ])
  })

  it.each([
    'function factory() { var Component = 1 }',
    'const factory = function () { var Component = 1 }',
    'const factory = () => { var Component = 1 }',
    'class Example { method() { var Component = 1 } }',
    'class Example { static { var Component = 1 } }',
    'namespace Example { var Component = 1 }',
    'const value = { method() { var Component = 1 } }',
  ])('ignores var bindings in nested scopes: %s', (declaration) => {
    expect(findConflicts("import { Component } from '@angular/core'\n" + declaration)).toEqual([])
  })

  it('does not count a single module-level var twice', () => {
    expect(findConflicts('var Component = 1')).toEqual([])
  })

  it('does not count a single exported var twice', () => {
    expect(findConflicts('export var Component = 1')).toEqual([])
  })
})

describe('TypeScript-specific module bindings', () => {
  it('does not treat a string-named ambient module as a value binding', () => {
    expect(
      findConflicts(`
import { Component } from '@angular/core'

declare module 'Component' {
  export const value: string
}
`),
    ).toEqual([])
  })

  it('detects conflicting TypeScript import-equals bindings', () => {
    expect(
      findConflicts(`
import { Component } from '@angular/core'
import Component = decorators.Component
`),
    ).toEqual(['Component'])
  })

  it('preserves independent TypeScript import-equals bindings', () => {
    expect(
      findConflicts(`
import { Component } from '@angular/core'
import Other = decorators.Component
`),
    ).toEqual([])
  })
})

describe('Type-only import-equals bindings', () => {
  it.each([
    'import type Component = require("./decorators")',
    'import type Component = decorators.Component',
  ])('ignores a type-only import-equals binding: %s', (declaration) => {
    expect(findConflicts("import { Component } from '@angular/core'\n" + declaration)).toEqual([])
  })

  it.each([
    'import Component = require("./decorators")',
    'export import Component = decorators.Component',
  ])('detects a value import-equals conflict: %s', (declaration) => {
    expect(findConflicts("import { Component } from '@angular/core'\n" + declaration)).toEqual([
      'Component',
    ])
  })
})
