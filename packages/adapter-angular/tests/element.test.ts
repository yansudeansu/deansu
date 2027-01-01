import { HtmlParser, parseTemplate } from '@angular/compiler'
import type { MarkupElement, SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { resolveAttribute } from '../src/attribute-resolution.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import { normalizeElement } from '../src/element.js'
import { createElementLocationResolver } from '../src/element-location.js'
import { collectNonBindableElements } from '../src/non-bindable.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function prepare(content: string) {
  const document: SourceDocument = {
    uri: 'file:///component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)

  const authored = new HtmlParser().parse(content, document.uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  const transformed = parseTemplate(content, document.uri, {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  const elements = collectAuthoredElements(authored.rootNodes)
  const nonBindable = collectNonBindableElements(elements)
  const index = createBindingIndex(transformed.nodes)
  const resolveLocations = createElementLocationResolver(source)

  return {
    document,
    normalize(position = 0, children: readonly MarkupElement[] = [], component?: SourceLocation) {
      const { element } = requireValue(elements[position])

      const resolutions = element.attrs.map((attribute) =>
        resolveAttribute(attribute, index, nonBindable.has(element)),
      )

      return normalizeElement(
        element,
        source,
        resolveLocations(element),
        resolutions,
        children,
        component,
      )
    },
  }
}

function normalize(content: string): MarkupElement {
  return prepare(content).normalize()
}

function readLocation(document: SourceDocument, location: SourceLocation | undefined): string {
  const resolved = requireValue(location)

  expect(resolved.uri).toBe(document.uri)

  return document.content.slice(resolved.range.start.offset, resolved.range.end.offset)
}

function createComponentLocation(): SourceLocation {
  const document: SourceDocument = {
    uri: 'file:///component.ts',
    languageId: 'typescript',
    content: 'class ExampleComponent {}',
  }

  return createSourceLocationResolver(document)(0, document.content.length)
}

describe('normalizeElement', () => {
  describe('authored representation', () => {
    it.each(['div', 'section', 'app-card', 'ng-container', 'ng-content', 'CustomElement'])(
      'preserves the authored %s element',
      (name) => {
        const element = normalize('<' + name + '></' + name + '>')

        expect(element).toMatchObject({
          origin: 'authored',
          structure: 'template',
          tagName: name,
          namespace: 'http://www.w3.org/1999/xhtml',
          attributes: [],
          dynamicAttributes: [],
          children: [],
        })

        expect(element).not.toHaveProperty('templateContent')
        expect(element).not.toHaveProperty('component')
      },
    )

    it('does not introduce an implicit structural directive wrapper', () => {
      const element = normalize('<div *ngIf="visible" class="card"></div>')

      expect(element).toMatchObject({
        origin: 'authored',
        tagName: 'div',
        attributes: [{ name: 'class', value: 'card' }],
        children: [],
      })

      expect(element).not.toHaveProperty('templateContent')
    })

    it('preserves the authored element inside a control-flow block', () => {
      const element = normalize('@if (visible) { <div class="card"></div> }')

      expect(element).toMatchObject({
        origin: 'authored',
        tagName: 'div',
        attributes: [{ name: 'class', value: 'card' }],
      })
    })
  })

  describe('namespace handling', () => {
    it.each([
      ['<svg></svg>', 'svg', 'http://www.w3.org/2000/svg'],
      ['<math></math>', 'math', 'http://www.w3.org/1998/Math/MathML'],
    ])('normalizes %s with its namespace', (content, name, namespace) => {
      expect(normalize(content)).toMatchObject({
        tagName: name,
        namespace,
        origin: 'authored',
        structure: 'template',
      })
    })

    it('preserves case-sensitive SVG names', () => {
      const result = prepare('<svg><foreignObject></foreignObject></svg>')

      expect(result.normalize(1)).toMatchObject({
        tagName: 'foreignObject',
        namespace: 'http://www.w3.org/2000/svg',
      })
    })

    it('preserves unknown namespace prefixes without inventing a URI', () => {
      const element = normalize('<custom:widget></custom:widget>')

      expect(element.tagName).toBe('custom:widget')
      expect(element).not.toHaveProperty('namespace')
    })
  })

  describe('children and template fragments', () => {
    it('preserves ordinary children in their supplied order', () => {
      const result = prepare('<section><div></div><p></p></section>')

      const children = [result.normalize(1), result.normalize(2)]

      const element = result.normalize(0, children)

      expect(element.children).toEqual(children)
      expect(element).not.toHaveProperty('templateContent')
    })

    it.each(['template', 'ng-template'])(
      'represents %s content as a separate template fragment',
      (name) => {
        const result = prepare('<' + name + '><div></div><p></p></' + name + '>')

        const children = [result.normalize(1), result.normalize(2)]

        const element = result.normalize(0, children)

        expect(element.children).toEqual([])
        expect(element.templateContent).toEqual(children)
      },
    )

    it.each(['template', 'ng-template'])('preserves an explicit empty fragment for %s', (name) => {
      const element = normalize('<' + name + '></' + name + '>')

      expect(element.children).toEqual([])
      expect(element.templateContent).toEqual([])
    })

    it('preserves nested template boundaries', () => {
      const result = prepare(`
        <ng-template>
          <template>
            <div></div>
          </template>
        </ng-template>
      `)

      const child = result.normalize(2)
      const inner = result.normalize(1, [child])
      const outer = result.normalize(0, [inner])

      expect(outer.children).toEqual([])
      expect(outer.templateContent).toEqual([inner])
      expect(inner.children).toEqual([])
      expect(inner.templateContent).toEqual([child])
    })

    it('does not create HTML template boundaries in SVG', () => {
      const result = prepare(`
        <svg>
          <template>
            <g></g>
          </template>
        </svg>
      `)

      const child = result.normalize(2)
      const element = result.normalize(1, [child])

      expect(element).toMatchObject({
        tagName: 'template',
        namespace: 'http://www.w3.org/2000/svg',
        children: [child],
      })

      expect(element).not.toHaveProperty('templateContent')
    })

    it('does not treat custom-namespaced templates as HTML fragments', () => {
      const element = normalize('<custom:template></custom:template>')

      expect(element.tagName).toBe('custom:template')
      expect(element).not.toHaveProperty('templateContent')
    })
  })

  describe('component ownership', () => {
    it('preserves an explicitly supplied component location', () => {
      const component = createComponentLocation()
      const result = prepare('<div></div>')
      const element = result.normalize(0, [], component)

      expect(element.component).toEqual(component)
      expect(element.location?.uri).toBe(result.document.uri)
      expect(element.component?.uri).toBe('file:///component.ts')
    })

    it('omits ownership when no component is supplied', () => {
      expect(normalize('<div></div>')).not.toHaveProperty('component')
    })

    it('preserves ownership on template declarations and content', () => {
      const component = createComponentLocation()
      const result = prepare('<ng-template><div></div></ng-template>')

      const child = result.normalize(1, [], component)
      const element = result.normalize(0, [child], component)

      expect(element.component).toEqual(component)
      expect(element.templateContent?.[0]?.component).toEqual(component)
    })

    it('does not infer component ownership from a custom tag name', () => {
      expect(normalize('<app-card></app-card>')).not.toHaveProperty('component')
    })
  })

  describe('attribute composition', () => {
    it('preserves normalized static and dynamic attributes', () => {
      const element = normalize(`
        <div
          class="card"
          [class.active]="enabled"
          [title]="heading"
          (click)="save()"
        ></div>
      `)

      expect(element.attributes).toMatchObject([{ name: 'class', value: 'card' }])

      expect(element.dynamicAttributes).toMatchObject([
        {
          kind: 'class-toggle',
          name: 'active',
          expression: 'enabled',
        },
        {
          kind: 'expression',
          name: 'title',
          expression: 'heading',
        },
      ])
    })

    it('preserves unresolved authored dynamic attributes', () => {
      const element = normalize('<div [class]="("></div>')

      expect(element.dynamicAttributes).toMatchObject([
        {
          kind: 'expression',
          name: 'class',
          expression: '(',
        },
      ])
    })

    it('preserves literal attributes in non-bindable descendants', () => {
      const result = prepare(`
        <div ngNonBindable>
          <span [class]="classes" class="{{ variant }}"></span>
        </div>
      `)

      const element = result.normalize(1)

      expect(element.attributes).toMatchObject([
        { name: '[class]', value: 'classes' },
        { name: 'class', value: '{{ variant }}' },
      ])

      expect(element.dynamicAttributes).toEqual([])
    })

    it('preserves bindings on non-bindable marker hosts', () => {
      const element = normalize('<div ngNonBindable [class]="classes"></div>')

      expect(element.attributes).toMatchObject([{ name: 'ngNonBindable', value: '' }])

      expect(element.dynamicAttributes).toMatchObject([
        {
          kind: 'expression',
          name: 'class',
          expression: 'classes',
        },
      ])
    })
  })

  describe('original source locations', () => {
    it('preserves complete element and tag locations', () => {
      const result = prepare('  <div class="card">Content</div>  ')

      const element = result.normalize()

      expect(readLocation(result.document, element.location)).toBe(
        '<div class="card">Content</div>',
      )

      expect(readLocation(result.document, element.startTagLocation)).toBe('<div class="card">')

      expect(readLocation(result.document, element.endTagLocation)).toBe('</div>')
    })

    it('omits the end tag location for void elements', () => {
      const result = prepare('<input class="field">')
      const element = result.normalize()

      expect(readLocation(result.document, element.location)).toBe('<input class="field">')

      expect(element).not.toHaveProperty('endTagLocation')
    })

    it('omits the end tag location for self-closing elements', () => {
      const result = prepare('<app-card />')
      const element = result.normalize()

      expect(readLocation(result.document, element.location)).toBe('<app-card />')

      expect(element).not.toHaveProperty('endTagLocation')
    })

    it('preserves attribute locations alongside element locations', () => {
      const result = prepare('<div class="card" [title]="heading"></div>')

      const element = result.normalize()
      const attribute = requireValue(element.attributes[0])
      const dynamic = requireValue(element.dynamicAttributes?.[0])

      expect(readLocation(result.document, attribute.valueLocation)).toBe('card')

      expect(readLocation(result.document, dynamic.expressionLocation)).toBe('heading')
    })

    it('preserves authored locations for implicitly closed elements', () => {
      const result = prepare('<ul><li>First<li>Second</ul>')
      const element = result.normalize(1)

      expect(readLocation(result.document, element.location)).toBe('<li>First')

      expect(element).not.toHaveProperty('endTagLocation')
    })
  })
})

describe('Angular element class evidence', () => {
  it.each([
    ['<div></div>', [], [], true],
    ['<div class="card active"></div>', ['card', 'active'], [], true],
    ['<div class="card card"></div>', ['card'], [], true],
    ['<div class=""></div>', [], [], true],
    ['<div [title]="title"></div>', [], [], true],
    ['<div class="card" [title]="title"></div>', ['card'], [], true],
    ['<div [class.card]="true"></div>', ['card'], [], true],
    ['<div [class.card]="false"></div>', [], [], true],
    ['<div [class.card]="enabled"></div>', [], ['card'], true],
    ['<div class="card" [class.card]="false"></div>', [], [], true],
    ['<div class="card" [class.card]="null"></div>', [], [], true],
    ['<div class="card" [class.card]="undefined"></div>', ['card'], [], true],
    ['<div class="card" [class.card]="enabled"></div>', [], ['card'], true],
    ['<div class="card" [class.active]="true"></div>', ['card', 'active'], [], true],
    ['<div class="card active" [class.card]="false"></div>', ['active'], [], true],
    ['<div [class.active]="true" [class.card]="false"></div>', ['active'], [], true],
    ['<div class="card" [attr.class]="\'active\'"></div>', ['active'], [], true],
    ['<div class="card" [attr.class]="null"></div>', [], [], true],
    ['<div class="card" [attr.class]="classes"></div>', [], [], false],
    ['<div [attr.class]="false"></div>', ['false'], [], true],
    ['<div class="card" [class]="\'active\'"></div>', [], ['active', 'card'], false],
    ['<div class="card" [ngClass]="\'active\'"></div>', [], ['active', 'card'], false],
    ['<div class="card" [class]="classes"></div>', [], ['card'], false],
    ['<div class="card {{ variant }}"></div>', [], ['card'], false],
    ['<div [attr.class]="\'card\'" [class.active]="true"></div>', [], ['card', 'active'], false],
    ['<div ngNonBindable class="card {{ variant }}"></div>', [], ['card'], false],
  ] satisfies [string, string[], string[], boolean][])(
    'preserves membership evidence for %s',
    (content, established, possible, complete) => {
      expect(normalize(content).classEvidence).toEqual({
        established,
        possible,
        complete,
      })
    },
  )
})

describe('Angular non-bindable class evidence', () => {
  it('preserves literal class membership inside non-bindable descendants', () => {
    const result = prepare('<div ngNonBindable><span class="card {{ variant }}"></span></div>')

    expect(result.normalize(1).classEvidence).toEqual({
      established: ['card', '{{', 'variant', '}}'],
      possible: [],
      complete: true,
    })
  })

  it('does not interpret literal class bindings inside non-bindable descendants', () => {
    const result = prepare(
      '<div ngNonBindable><span class="card" [class.card]="false"></span></div>',
    )

    expect(result.normalize(1).classEvidence).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })
})

describe('normalized element identity', () => {
  it.each([
    ['<div></div>', 'unknown'],
    ['<app-card></app-card>', 'unknown'],
    ['<ng-container></ng-container>', 'special'],
    ['<ng-content></ng-content>', 'special'],
    ['<ng-template></ng-template>', 'special'],
  ] as const)('classifies %s as %s', (markup, identity) => {
    expect(normalize(markup).identity).toBe(identity)
  })
})
