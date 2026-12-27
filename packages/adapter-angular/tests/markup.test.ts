import { HtmlParser, parseTemplate } from '@angular/compiler'
import type { MarkupElement, SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createBindingIndex } from '../src/binding-index.js'
import { discoverMarkup } from '../src/markup.js'
import { createExternalTemplateSource } from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function discover(content: string, component?: SourceLocation, includeBindings = true) {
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

  const index = createBindingIndex(includeBindings ? transformed.nodes : [])

  return {
    document,
    ...discoverMarkup(authored.rootNodes, source, index, component),
  }
}

function tagNames(elements: readonly MarkupElement[]): string[] {
  return elements.map((element) => element.tagName)
}

function flatten(elements: readonly MarkupElement[]): readonly MarkupElement[] {
  return elements.flatMap((element) => [
    element,
    ...flatten(element.children),
    ...flatten(element.templateContent ?? []),
  ])
}

function createComponentLocation(): SourceLocation {
  const document: SourceDocument = {
    uri: 'file:///component.ts',
    languageId: 'typescript',
    content: 'class ExampleComponent {}',
  }

  return createSourceLocationResolver(document)(0, document.content.length)
}

function readLocation(document: SourceDocument, location: SourceLocation | undefined): string {
  const resolved = requireValue(location)

  expect(resolved.uri).toBe(document.uri)

  return document.content.slice(resolved.range.start.offset, resolved.range.end.offset)
}

describe('discoverMarkup', () => {
  describe('root elements', () => {
    it.each(['', '   ', 'Plain text', '<!-- Comment -->', '{{ expression }}', '@let value = 1;'])(
      'returns no elements for %j',
      (content) => {
        const result = discover(content)

        expect(result.elements).toEqual([])
        expect(result.evidence).toEqual([])
      },
    )

    it('discovers a single authored root', () => {
      const result = discover('<div></div>')

      expect(tagNames(result.elements)).toEqual(['div'])
      expect(result.evidence).toHaveLength(1)
    })

    it('preserves multiple roots in authored order', () => {
      const result = discover('<header></header><main></main><footer></footer>')

      expect(tagNames(result.elements)).toEqual(['header', 'main', 'footer'])
    })

    it('ignores text and comments between roots', () => {
      const result = discover('Before<div></div><!-- Comment --><p></p>After')

      expect(tagNames(result.elements)).toEqual(['div', 'p'])
    })
  })

  describe('hierarchy assembly', () => {
    it('preserves nested parent-child relationships', () => {
      const result = discover('<section><div><span></span></div></section>')

      const section = requireValue(result.elements[0])
      const div = requireValue(section.children[0])

      expect(tagNames(section.children)).toEqual(['div'])
      expect(tagNames(div.children)).toEqual(['span'])
    })

    it('preserves sibling order at every nesting level', () => {
      const result = discover(`
        <section>
          <header></header>
          <main>
            <article></article>
            <aside></aside>
          </main>
          <footer></footer>
        </section>
      `)

      const section = requireValue(result.elements[0])
      const main = requireValue(section.children[1])

      expect(tagNames(section.children)).toEqual(['header', 'main', 'footer'])

      expect(tagNames(main.children)).toEqual(['article', 'aside'])
    })

    it('does not mix children belonging to different roots', () => {
      const result = discover(`
        <section><div></div></section>
        <article><p></p></article>
      `)

      expect(tagNames(requireValue(result.elements[0]).children)).toEqual(['div'])

      expect(tagNames(requireValue(result.elements[1]).children)).toEqual(['p'])
    })

    it('does not duplicate authored elements', () => {
      const result = discover(`
        <section>
          <div><span></span></div>
          <p></p>
        </section>
      `)

      expect(tagNames(flatten(result.elements))).toEqual(['section', 'div', 'span', 'p'])

      expect(result.evidence).toHaveLength(4)
    })

    it('does not introduce implicit table elements', () => {
      const result = discover('<table><tr><td>Cell</td></tr></table>')

      expect(tagNames(flatten(result.elements))).toEqual(['table', 'tr', 'td'])
    })

    it('preserves implicitly closed sibling elements', () => {
      const result = discover('<ul><li>First<li>Second</ul>')
      const list = requireValue(result.elements[0])

      expect(tagNames(list.children)).toEqual(['li', 'li'])
    })
  })

  describe('Angular template constructs', () => {
    it('does not introduce structural directive wrappers', () => {
      const result = discover(`
        <section>
          <div *ngIf="visible" [class.active]="enabled"></div>
        </section>
      `)

      expect(tagNames(flatten(result.elements))).toEqual(['section', 'div'])

      expect(result.evidence).toHaveLength(2)

      const evidence = requireValue(result.evidence[1])

      expect(evidence.resolutions).toMatchObject([
        {
          status: 'excluded',
          reason: 'structural',
        },
        {
          status: 'dynamic',
          correlation: { status: 'resolved' },
        },
      ])
    })

    it('preserves authored elements across conditional branches', () => {
      const result = discover(`
        <section>
          @if (visible) {
            <article></article>
          } @else {
            <aside></aside>
          }
          <footer></footer>
        </section>
      `)

      expect(tagNames(requireValue(result.elements[0]).children)).toEqual([
        'article',
        'aside',
        'footer',
      ])
    })

    it('preserves loop and empty-block elements', () => {
      const result = discover(`
        @for (item of items; track item.id) {
          <article></article>
        } @empty {
          <p></p>
        }
      `)

      expect(tagNames(result.elements)).toEqual(['article', 'p'])
    })

    it('preserves authored Angular special elements', () => {
      const result = discover(`
        <ng-container>
          <ng-content></ng-content>
        </ng-container>
      `)

      expect(tagNames(flatten(result.elements))).toEqual(['ng-container', 'ng-content'])
    })

    it.each(['template', 'ng-template'])(
      'assembles %s content separately from ordinary children',
      (name) => {
        const result = discover(
          '<section><' + name + '><div></div><p></p></' + name + '><footer></footer></section>',
        )

        const section = requireValue(result.elements[0])
        const template = requireValue(section.children[0])

        expect(tagNames(section.children)).toEqual([name, 'footer'])

        expect(template.children).toEqual([])
        expect(tagNames(template.templateContent ?? [])).toEqual(['div', 'p'])
      },
    )

    it('preserves nested template fragments', () => {
      const result = discover(`
        <ng-template>
          <template>
            <div></div>
          </template>
        </ng-template>
      `)

      const outer = requireValue(result.elements[0])
      const inner = requireValue(outer.templateContent?.[0])

      expect(outer.children).toEqual([])
      expect(inner.children).toEqual([])
      expect(tagNames(inner.templateContent ?? [])).toEqual(['div'])
    })

    it('preserves authored ICU case elements', () => {
      const result = discover(`
        <section>
          {count, plural,
            =0 {<p>None</p>}
            other {<span>Items</span>}
          }
        </section>
      `)

      expect(tagNames(requireValue(result.elements[0]).children)).toEqual(['p', 'span'])
    })
  })

  describe('attribute evidence', () => {
    it('preserves evidence in forward authored order', () => {
      const result = discover(`
        <section>
          <div><span></span></div>
          <p></p>
        </section>
        <footer></footer>
      `)

      expect(result.evidence.map(({ element }) => element.name)).toEqual([
        'section',
        'div',
        'span',
        'p',
        'footer',
      ])
    })

    it('preserves all attribute resolutions in authored order', () => {
      const result = discover(`
        <div
          class="card"
          [class.active]="enabled"
          (click)="save()"
          title="Example"
        ></div>
      `)

      const evidence = requireValue(result.evidence[0])

      expect(evidence.resolutions.map(({ status }) => status)).toEqual([
        'static',
        'dynamic',
        'excluded',
        'static',
      ])

      expect(evidence.resolutions.map(({ attribute }) => attribute.name)).toEqual([
        'class',
        '[class.active]',
        '(click)',
        'title',
      ])
    })

    it('retains correlated expression evidence', () => {
      const result = discover('<div [class.active]="enabled"></div>')

      expect(requireValue(result.evidence[0]).resolutions).toMatchObject([
        {
          status: 'dynamic',
          correlation: {
            status: 'resolved',
            binding: { name: 'active' },
            expression: { source: 'enabled' },
          },
        },
      ])
    })

    it('retains malformed expression evidence', () => {
      const result = discover('<div [class]="("></div>')

      expect(requireValue(result.evidence[0]).resolutions).toMatchObject([
        {
          status: 'dynamic',
          correlation: {
            status: 'unresolved',
            reason: 'malformed-expression',
          },
        },
      ])
    })

    it('preserves authored evidence without transformed bindings', () => {
      const result = discover('<div class="card" [class]="classes"></div>', undefined, false)

      expect(requireValue(result.evidence[0]).resolutions).toMatchObject([
        { status: 'static' },
        {
          status: 'dynamic',
          correlation: { status: 'missing' },
        },
      ])

      expect(result.elements[0]?.dynamicAttributes).toMatchObject([
        {
          name: 'class',
          expression: 'classes',
        },
      ])
    })

    it('retains distinct duplicate authored attributes', () => {
      const result = discover('<div class="first" class="second"></div>')

      expect(requireValue(result.evidence[0]).resolutions).toHaveLength(2)

      expect(result.elements[0]?.attributes).toMatchObject([
        { name: 'class', value: 'first' },
        { name: 'class', value: 'second' },
      ])
    })

    it('retains evidence for elements without attributes', () => {
      const result = discover('<div></div>')

      expect(requireValue(result.evidence[0]).resolutions).toEqual([])
    })
  })

  describe('non-bindable context', () => {
    it('preserves host bindings while treating descendants literally', () => {
      const result = discover(`
        <section ngNonBindable [title]="heading">
          <div [class]="classes">
            <span class="{{ variant }}"></span>
          </div>
        </section>
      `)

      const section = requireValue(result.elements[0])
      const div = requireValue(section.children[0])
      const span = requireValue(div.children[0])

      expect(section.dynamicAttributes).toMatchObject([{ name: 'title', expression: 'heading' }])

      expect(div.attributes).toMatchObject([{ name: '[class]', value: 'classes' }])

      expect(span.attributes).toMatchObject([{ name: 'class', value: '{{ variant }}' }])

      expect(div.dynamicAttributes).toEqual([])
      expect(span.dynamicAttributes).toEqual([])
    })

    it('does not propagate non-bindable context to siblings', () => {
      const result = discover(`
        <section>
          <div ngNonBindable>
            <span [class]="literal"></span>
          </div>
          <p [class]="dynamic"></p>
        </section>
      `)

      const section = requireValue(result.elements[0])
      const paragraph = requireValue(section.children[1])

      expect(paragraph.dynamicAttributes).toMatchObject([{ name: 'class', expression: 'dynamic' }])
    })

    it('retains literal attribute resolution evidence', () => {
      const result = discover(`
        <div ngNonBindable>
          <span [class]="classes"></span>
        </div>
      `)

      expect(requireValue(result.evidence[1]).resolutions).toMatchObject([
        {
          status: 'static',
          attribute: {
            name: '[class]',
            value: 'classes',
          },
        },
      ])
    })
  })

  describe('component ownership', () => {
    it('propagates ownership to every authored element', () => {
      const component = createComponentLocation()

      const result = discover(
        `
        <section>
          <div></div>
          <ng-template>
            <span></span>
          </ng-template>
        </section>
        <footer></footer>
      `,
        component,
      )

      const elements = flatten(result.elements)

      expect(elements).toHaveLength(5)

      for (const element of elements) {
        expect(element.component).toEqual(component)
      }
    })

    it('omits ownership throughout an unowned template', () => {
      const result = discover(`
        <section>
          <ng-template><div></div></ng-template>
        </section>
      `)

      for (const element of flatten(result.elements)) {
        expect(element).not.toHaveProperty('component')
      }
    })

    it('keeps element locations separate from component ownership', () => {
      const component = createComponentLocation()
      const result = discover('<div></div>', component)
      const element = requireValue(result.elements[0])

      expect(element.location?.uri).toBe(result.document.uri)
      expect(element.component?.uri).toBe(component.uri)
    })
  })

  describe('source locations and namespaces', () => {
    it('preserves original locations throughout the hierarchy', () => {
      const result = discover('<section><div class="card"></div></section>')

      const section = requireValue(result.elements[0])
      const div = requireValue(section.children[0])

      expect(readLocation(result.document, section.location)).toBe(
        '<section><div class="card"></div></section>',
      )

      expect(readLocation(result.document, div.location)).toBe('<div class="card"></div>')

      expect(readLocation(result.document, div.attributes[0]?.valueLocation)).toBe('card')
    })

    it('preserves namespace transitions within the hierarchy', () => {
      const result = discover(`
        <svg>
          <foreignObject>
            <div></div>
          </foreignObject>
          <circle />
        </svg>
      `)

      const svg = requireValue(result.elements[0])
      const foreignObject = requireValue(svg.children[0])
      const div = requireValue(foreignObject.children[0])
      const circle = requireValue(svg.children[1])

      expect(svg.namespace).toBe('http://www.w3.org/2000/svg')
      expect(foreignObject.namespace).toBe(svg.namespace)
      expect(circle.namespace).toBe(svg.namespace)
      expect(div.namespace).toBe('http://www.w3.org/1999/xhtml')
    })

    it('preserves recovered elements from incomplete markup', () => {
      const result = discover('<section><div>Content')

      expect(tagNames(flatten(result.elements))).toEqual(['section', 'div'])
    })
  })
})
