import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

function analyze(content: string, allowDiagnostics = false) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content,
  }

  const parsed = parseAngularDocument(document)

  if (!allowDiagnostics) {
    expect(parsed.diagnostics).toEqual([])
  }

  if (!parsed.ast) {
    throw new Error('Expected a parsed TypeScript document')
  }

  const source = createAngularSource(document)
  const components = discoverComponents(parsed.ast, source)

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  return { components, document, source, read, diagnostics: parsed.diagnostics }
}

describe('Angular component declaration discovery', () => {
  it('recognizes an authored Angular component declaration', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

@Component({ template: '<div></div>' })
class CardComponent {}
`)

    expect(components).toHaveLength(1)
    expect(components[0]?.declaration).toMatchObject({
      name: 'CardComponent',
      evidence: {
        kind: 'source',
      },
    })

    expect(components[0]?.decorators[0]?.type).toBe('CallExpression')
  })

  it('recognizes multiple components in authored order', () => {
    const { components } = analyze(`
import { Component as NgComponent } from '@angular/core'
import * as ng from '@angular/core'

@NgComponent({ template: '<div></div>' })
class FirstComponent {}

@ng.Component({ templateUrl: './second.html' })
export class SecondComponent {}

@NgComponent({})
export default class ThirdComponent {}
`)

    expect(components.map(({ declaration }) => declaration.name)).toEqual([
      'FirstComponent',
      'SecondComponent',
      'ThirdComponent',
    ])
  })

  it('preserves anonymous default-exported components', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

@Component({})
export default class {}
`)

    expect(components).toHaveLength(1)
    expect(components[0]?.declaration).not.toHaveProperty('name')
    expect(components[0]?.declaration).not.toHaveProperty('nameLocation')
  })

  it('does not require a capitalized component name', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

@Component({})
class card {}
`)

    expect(components[0]?.declaration.name).toBe('card')
  })

  it('recognizes abstract decorated classes', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

@Component({})
abstract class BaseComponent {}
`)

    expect(components[0]?.declaration.name).toBe('BaseComponent')
  })

  it('preserves component identity with dynamic metadata', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

@Component(createMetadata())
class CardComponent {}
`)

    expect(components).toHaveLength(1)
    expect(components[0]?.declaration.name).toBe('CardComponent')
    expect(components[0]?.decorators[0]?.arguments).toMatchObject([{ type: 'CallExpression' }])
  })

  it('finds the Angular decorator among unrelated decorators', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

@custom
@OtherDecorator()
@Component({})
class CardComponent {}
`)

    expect(components).toHaveLength(1)
    expect(components[0]?.decorators[0]?.callee).toMatchObject({
      type: 'Identifier',
      name: 'Component',
    })
  })

  it.each([
    {
      imports: '',
      declaration: '@Component({}) class CardComponent {}',
    },
    {
      imports: "import { Component } from './decorators'",
      declaration: '@Component({}) class CardComponent {}',
    },
    {
      imports: "import type { Component } from '@angular/core'",
      declaration: '@Component({}) class CardComponent {}',
    },
    {
      imports: "import { type Component } from '@angular/core'",
      declaration: '@Component({}) class CardComponent {}',
    },
    {
      imports: "import { Directive } from '@angular/core'",
      declaration: '@Directive({}) class CardDirective {}',
    },
    {
      imports: "import { Component } from '@angular/core'",
      declaration: 'class CardComponent {}',
    },
    {
      imports: "import { Component } from '@angular/core'",
      declaration: '@Component class CardComponent {}',
    },
    {
      imports: "import { Component } from '@angular/core'",
      declaration: 'export const value = 1',
    },
    {
      imports: "import { Component } from '@angular/core'",
      declaration: 'export { Component }',
    },
  ])('ignores unsupported declaration: $declaration', (fixture) => {
    const { components } = analyze(fixture.imports + '\n' + fixture.declaration)

    expect(components).toEqual([])
  })

  it('does not associate nested shadowed decorators with module imports', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

function createComponent(Component: unknown) {
  @Component({})
  class NestedComponent {}

  return NestedComponent
}

@Component({})
class TopLevelComponent {}
`)

    expect(components.map(({ declaration }) => declaration.name)).toEqual(['TopLevelComponent'])
  })
})

describe('Angular component declaration source evidence', () => {
  it('preserves authored declaration and name locations', () => {
    const authored = `@Component({})
class CardComponent {}`

    const { components, read } = analyze("import { Component } from '@angular/core'\n\n" + authored)

    const component = components[0]

    if (!component?.declaration.nameLocation) {
      throw new Error('Expected a named component declaration')
    }

    expect(read(component.declaration.location)).toBe(authored)
    expect(read(component.declaration.nameLocation)).toBe('CardComponent')
  })

  it('preserves import and decorator evidence locations', () => {
    const { components, read } = analyze(`
import { Component as NgComponent } from '@angular/core'

@NgComponent({ template: '<div></div>' })
class CardComponent {}
`)

    const component = components[0]

    if (!component) {
      throw new Error('Expected a component declaration')
    }

    expect(component.declaration.evidence.kind).toBe('source')
    expect(component.declaration.evidence.reason.length).toBeGreaterThan(0)

    expect(component.declaration.evidence.locations.map(read)).toEqual([
      'Component as NgComponent',
      "@NgComponent({ template: '<div></div>' })",
    ])
  })

  it('preserves namespace import evidence', () => {
    const { components, read } = analyze(`
import * as ng from '@angular/core'

@ng.Component({})
class CardComponent {}
`)

    const component = components[0]

    if (!component) {
      throw new Error('Expected a component declaration')
    }

    expect(component.declaration.evidence.locations.map(read)).toEqual([
      '* as ng',
      '@ng.Component({})',
    ])
  })

  it('preserves UTF-16 locations after astral characters and CRLF', () => {
    const content = [
      "import { Component } from '@angular/core'",
      '// 🎨',
      '@Component({})',
      'class CardComponent {}',
    ].join('\r\n')

    const { components, document } = analyze(content)
    const offset = content.indexOf('CardComponent')

    expect(components[0]?.declaration.nameLocation).toEqual({
      uri: document.uri,
      range: {
        start: { line: 3, column: 6, offset },
        end: {
          line: 3,
          column: 19,
          offset: offset + 13,
        },
      },
    })
  })

  it('preserves independent ownership locations for multiple components', () => {
    const { components, read } = analyze(`
import { Component } from '@angular/core'

@Component({})
class FirstComponent {}

@Component({})
class SecondComponent {}
`)

    expect(components.map(({ declaration }) => read(declaration.location))).toEqual([
      '@Component({})\nclass FirstComponent {}',
      '@Component({})\nclass SecondComponent {}',
    ])
  })
})

describe('Multiple Angular component decorators', () => {
  it('preserves one component declaration with multiple decorator calls', () => {
    const { components, read } = analyze(`
import { Component } from '@angular/core'

@Component({ template: '<div></div>' })
@Component({ template: '<span></span>' })
class CardComponent {}
`)

    expect(components).toHaveLength(1)

    const component = components[0]

    if (!component) {
      throw new Error('Expected a component declaration')
    }

    expect(component.declaration.name).toBe('CardComponent')
    expect(component.decorators).toHaveLength(2)

    expect(component.declaration.evidence.locations.map(read)).toEqual([
      'Component',
      "@Component({ template: '<div></div>' })",
      'Component',
      "@Component({ template: '<span></span>' })",
    ])
  })

  it('preserves matching decorators from different Angular imports', () => {
    const { components, read } = analyze(`
import { Component as NgComponent } from '@angular/core'
import * as ng from '@angular/core'

@NgComponent({})
@OtherDecorator()
@ng.Component({})
class CardComponent {}
`)

    expect(components).toHaveLength(1)

    const component = components[0]

    if (!component) {
      throw new Error('Expected a component declaration')
    }

    expect(component.decorators).toHaveLength(2)

    expect(component.declaration.evidence.locations.map(read)).toEqual([
      'Component as NgComponent',
      '@NgComponent({})',
      '* as ng',
      '@ng.Component({})',
    ])
  })
})

describe('Ambiguous Angular component bindings', () => {
  it.each([
    "import { Component } from './decorators'",
    "import { Component } from '@angular/core'",
    'const Component = customDecorator',
    'const { decorator: Component } = decorators',
    'if (enabled) { var Component = customDecorator }',
    'enum Component { Example }',
    'namespace Component {}',
    'import Component = decorators.Component',
  ])('does not discover components with a conflicting binding: %s', (declaration) => {
    const { components } = analyze(
      "import { Component } from '@angular/core'\n" +
        declaration +
        '\n@Component({}) class CardComponent {}',
      true,
    )

    expect(components).toEqual([])
  })

  it('rejects a conflicting aliased Angular import', () => {
    const { components } = analyze(
      `
import { Component as NgComponent } from '@angular/core'
const NgComponent = customDecorator

@NgComponent({})
class CardComponent {}
`,
      true,
    )

    expect(components).toEqual([])
  })

  it('rejects a conflicting Angular namespace import', () => {
    const { components } = analyze(
      `
import * as ng from '@angular/core'
const ng = customDecorators

@ng.Component({})
class CardComponent {}
`,
      true,
    )

    expect(components).toEqual([])
  })

  it('preserves independent Angular bindings when another binding conflicts', () => {
    const { components, read } = analyze(
      `
import { Component, Component as NgComponent } from '@angular/core'
import * as ng from '@angular/core'

const Component = customDecorator

@Component({})
class AmbiguousComponent {}

@NgComponent({})
class AliasedComponent {}

@ng.Component({})
class NamespaceComponent {}
`,
      true,
    )

    expect(components.map(({ declaration }) => declaration.name)).toEqual([
      'AliasedComponent',
      'NamespaceComponent',
    ])

    expect(components.map(({ declaration }) => declaration.evidence.locations.map(read))).toEqual([
      ['Component as NgComponent', '@NgComponent({})'],
      ['* as ng', '@ng.Component({})'],
    ])
  })

  it('preserves components when an unrelated binding produces a parser error', () => {
    const { components, diagnostics } = analyze(
      `
import { Component } from '@angular/core'

const unrelated = 1
const unrelated = 2

@Component({})
class CardComponent {}
`,
      true,
    )

    expect(diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'angular-parse-error' })]),
    )

    expect(components.map(({ declaration }) => declaration.name)).toEqual(['CardComponent'])
  })

  it.each([
    'type Component = unknown',
    'interface Component {}',
    "import type { Component } from './types'",
    "import type Component = require('./types')",
  ])('preserves component recognition alongside a type-only binding: %s', (declaration) => {
    const { components } = analyze(
      "import { Component } from '@angular/core'\n" +
        declaration +
        '\n@Component({}) class CardComponent {}',
      true,
    )

    expect(components.map(({ declaration }) => declaration.name)).toEqual(['CardComponent'])
  })

  it('preserves module-level components alongside nested variable shadowing', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

function factory() {
  var Component = customDecorator

  @Component({})
  class NestedComponent {}
}

if (enabled) {
  const Component = customDecorator
}

@Component({})
class CardComponent {}
`)

    expect(components.map(({ declaration }) => declaration.name)).toEqual(['CardComponent'])
  })
})

describe('Ambient Angular component declarations', () => {
  it('does not discover undecorated ambient classes', () => {
    const { components } = analyze(`
import { Component } from '@angular/core'

declare class AmbientComponent {}

@Component({})
class CardComponent {}
`)

    expect(components.map(({ declaration }) => declaration.name)).toEqual(['CardComponent'])
  })

  it('reports a parser failure for a decorated ambient class', () => {
    const document: SourceDocument = {
      uri: 'file:///ambient.component.ts',
      languageId: 'typescript',
      content: `
import { Component } from '@angular/core'

@Component({})
declare class AmbientComponent {}
`,
    }

    const parsed = parseAngularDocument(document)

    expect(parsed.ast).toBeUndefined()
    expect(parsed.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'angular-parse-failed',
          severity: 'error',
        }),
      ]),
    )
  })
})
