import { describe, expect, it } from 'vitest'
import { discoverComponentImports, resolveComponentImport } from '../src/component-imports.js'
import { parseAngularDocument } from '../src/parser.js'

function parseSource(content: string) {
  const result = parseAngularDocument({
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content,
  })

  expect(result.diagnostics).toEqual([])

  if (!result.ast) {
    throw new Error('Expected a parsed TypeScript document')
  }

  return result.ast
}

function resolveDecorator(imports: string, decorator: string) {
  const ast = parseSource(`
${imports}

@${decorator}
class CardComponent {}
`)

  const declaration = ast.program.body.find((statement) => statement.type === 'ClassDeclaration')

  const expression = declaration?.decorators?.[0]?.expression

  if (expression?.type !== 'CallExpression') {
    throw new Error('Expected a decorator call expression')
  }

  return resolveComponentImport(expression, discoverComponentImports(ast))
}

describe('Angular component import discovery', () => {
  it('discovers a named Component import', () => {
    const ast = parseSource("import { Component } from '@angular/core'")

    const imports = discoverComponentImports(ast)

    expect([...imports.named.keys()]).toEqual(['Component'])
    expect(imports.namespaces.size).toBe(0)
    expect(imports.named.get('Component')).toMatchObject({
      type: 'ImportSpecifier',
      imported: { name: 'Component' },
      local: { name: 'Component' },
    })
  })

  it('preserves aliased local import names', () => {
    const ast = parseSource("import { Component as NgComponent } from '@angular/core'")

    const imports = discoverComponentImports(ast)

    expect([...imports.named.keys()]).toEqual(['NgComponent'])
    expect(imports.named.get('NgComponent')).toMatchObject({
      imported: { name: 'Component' },
      local: { name: 'NgComponent' },
    })
  })

  it('discovers namespace imports', () => {
    const ast = parseSource("import * as ng from '@angular/core'")

    const imports = discoverComponentImports(ast)

    expect(imports.named.size).toBe(0)
    expect([...imports.namespaces.keys()]).toEqual(['ng'])
    expect(imports.namespaces.get('ng')).toMatchObject({
      type: 'ImportNamespaceSpecifier',
      local: { name: 'ng' },
    })
  })

  it('recognizes string-named Component imports', () => {
    const ast = parseSource('import { "Component" as NgComponent } from "@angular/core"')

    expect(discoverComponentImports(ast).named.get('NgComponent')).toMatchObject({
      imported: { type: 'StringLiteral', value: 'Component' },
    })
  })

  it('discovers multiple Angular import bindings', () => {
    const ast = parseSource(`
import { Component } from '@angular/core'
import { Component as NgComponent } from '@angular/core'
import * as ng from '@angular/core'
`)

    const imports = discoverComponentImports(ast)

    expect([...imports.named.keys()]).toEqual(['Component', 'NgComponent'])
    expect([...imports.namespaces.keys()]).toEqual(['ng'])
  })

  it.each([
    "import { Component } from './decorators'",
    "import { Component } from '@angular/core/testing'",
    "import type { Component } from '@angular/core'",
    "import { type Component } from '@angular/core'",
    "import type * as ng from '@angular/core'",
    "import Component from '@angular/core'",
    "import { Directive, Injectable } from '@angular/core'",
    "import '@angular/core'",
    'const Component = () => {}',
    'class CardComponent {}',
  ])('ignores unrelated or unsupported imports: %s', (content) => {
    const imports = discoverComponentImports(parseSource(content))

    expect(imports.named.size).toBe(0)
    expect(imports.namespaces.size).toBe(0)
  })

  it('retains value imports alongside type-only specifiers', () => {
    const ast = parseSource(`
import {
  type Component as ComponentType,
  Component as NgComponent,
  Directive,
} from '@angular/core'
`)

    const imports = discoverComponentImports(ast)

    expect([...imports.named.keys()]).toEqual(['NgComponent'])
  })
})

describe('Angular component decorator import resolution', () => {
  it.each([
    {
      imports: "import { Component } from '@angular/core'",
      decorator: 'Component({})',
      local: 'Component',
      type: 'ImportSpecifier',
    },
    {
      imports: "import { Component as NgComponent } from '@angular/core'",
      decorator: 'NgComponent({})',
      local: 'NgComponent',
      type: 'ImportSpecifier',
    },
    {
      imports: "import * as ng from '@angular/core'",
      decorator: 'ng.Component({})',
      local: 'ng',
      type: 'ImportNamespaceSpecifier',
    },
  ])('resolves $decorator to its authored import', (fixture) => {
    expect(resolveDecorator(fixture.imports, fixture.decorator)).toMatchObject({
      type: fixture.type,
      local: { name: fixture.local },
    })
  })

  it.each([
    {
      imports: '',
      decorator: 'Component({})',
    },
    {
      imports: "import { Component } from './decorators'",
      decorator: 'Component({})',
    },
    {
      imports: "import type { Component } from '@angular/core'",
      decorator: 'Component({})',
    },
    {
      imports: "import { Component as NgComponent } from '@angular/core'",
      decorator: 'Component({})',
    },
    {
      imports: "import * as ng from '@angular/core'",
      decorator: 'ng.Directive({})',
    },
    {
      imports: "import * as ng from '@angular/core'",
      decorator: 'other.Component({})',
    },
    {
      imports: "import { Component } from '@angular/core'",
      decorator: 'other.Component({})',
    },
    {
      imports: "import * as ng from '@angular/core'",
      decorator: '(ng["Component"])({})',
    },
    {
      imports: "import * as ng from '@angular/core'",
      decorator: 'ng.nested.Component({})',
    },
    {
      imports: "import { Component } from '@angular/core'",
      decorator: 'factory()({})',
    },
    {
      imports: `
import { Component } from '@angular/core'
const Alias = Component
`,
      decorator: 'Alias({})',
    },
  ])('does not resolve unsupported decorator $decorator', (fixture) => {
    expect(resolveDecorator(fixture.imports, fixture.decorator)).toBeUndefined()
  })

  it('recognizes the import independently of metadata resolution', () => {
    expect(
      resolveDecorator("import { Component } from '@angular/core'", 'Component(createMetadata())'),
    ).toMatchObject({
      type: 'ImportSpecifier',
      local: { name: 'Component' },
    })
  })
})
