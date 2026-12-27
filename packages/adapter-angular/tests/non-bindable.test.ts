import { HtmlParser, parseTemplate } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { resolveAttribute } from '../src/attribute-resolution.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { createBindingIndex } from '../src/binding-index.js'
import { collectNonBindableElements } from '../src/non-bindable.js'

function inspect(content: string) {
  const uri = 'file:///component.html'

  const authored = new HtmlParser().parse(content, uri, {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })

  const elements = collectAuthoredElements(authored.rootNodes)
  const nonBindable = collectNonBindableElements(elements)

  return {
    elements,
    nonBindable,
    names: elements
      .filter(({ element }) => nonBindable.has(element))
      .map(({ element }) => element.name),
  }
}

function inspectBindings(content: string) {
  const result = inspect(content)

  const transformed = parseTemplate(content, 'file:///component.html', {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  const index = createBindingIndex(transformed.nodes)

  return result.elements.map(({ element }) => ({
    name: element.name,
    nonBindable: result.nonBindable.has(element),
    attributes: element.attrs.map((attribute) => ({
      name: attribute.name,
      resolution: resolveAttribute(attribute, index, result.nonBindable.has(element)),
    })),
  }))
}

describe('collectNonBindableElements', () => {
  describe('marker recognition', () => {
    it.each([
      'ngNonBindable',
      'ngNonBindable=""',
      'ngNonBindable="false"',
      'ngNonBindable="true"',
      'ngNonBindable="0"',
      'ngNonBindable="arbitrary"',
      'ngNonBindable="{{ enabled }}"',
    ])('recognizes %s independently of its value', (marker) => {
      const result = inspect(`
        <div ${marker}>
          <span>
            <b></b>
          </span>
        </div>
        <p></p>
      `)

      expect(result.names).toEqual(['span', 'b'])
      expect(result.nonBindable.size).toBe(2)
    })

    it.each([
      'ngnonbindable',
      'NGNONBINDABLE',
      'NgNonBindable',
      'ng-non-bindable',
      'data-ngNonBindable',
      'custom:ngNonBindable',
      '[ngNonBindable]="true"',
      'bind-ngNonBindable="true"',
      '[attr.ngNonBindable]="true"',
      '[(ngNonBindable)]="enabled"',
      'bindon-ngNonBindable="enabled"',
      'title="ngNonBindable"',
      'class="ngNonBindable"',
    ])('does not recognize %s as a marker', (marker) => {
      const result = inspect(`
        <div ${marker}>
          <span>
            <b></b>
          </span>
        </div>
      `)

      expect(result.names).toEqual([])
      expect(result.nonBindable.size).toBe(0)
    })

    it('recognizes the marker after unrelated attributes', () => {
      const result = inspect(`
        <div id="host" class="card" ngNonBindable>
          <span></span>
        </div>
      `)

      expect(result.names).toEqual(['span'])
    })

    it('handles duplicate markers without duplicating elements', () => {
      const result = inspect(`
        <div ngNonBindable ngNonBindable="false">
          <span></span>
        </div>
      `)

      expect(result.names).toEqual(['span'])
      expect(result.nonBindable.size).toBe(1)
    })
  })

  describe('hierarchical propagation', () => {
    it('returns an empty set for empty input', () => {
      expect(collectNonBindableElements([]).size).toBe(0)
    })

    it('returns an empty set for text-only templates', () => {
      expect(inspect('Plain text').nonBindable.size).toBe(0)
    })

    it('does not suppress ordinary nested elements', () => {
      const result = inspect(`
        <section>
          <div>
            <span></span>
          </div>
        </section>
      `)

      expect(result.names).toEqual([])
    })

    it('does not suppress the marker host itself', () => {
      const result = inspect('<div ngNonBindable></div>')

      expect(result.names).toEqual([])
    })

    it('propagates through multiple descendant levels', () => {
      const result = inspect(`
        <section ngNonBindable>
          <div>
            <article>
              <p>
                <span></span>
              </p>
            </article>
          </div>
        </section>
      `)

      expect(result.names).toEqual(['div', 'article', 'p', 'span'])
    })

    it('propagates to all children of a marker host', () => {
      const result = inspect(`
        <div ngNonBindable>
          <span></span>
          <b></b>
          <i></i>
        </div>
      `)

      expect(result.names).toEqual(['span', 'b', 'i'])
    })

    it('does not propagate to preceding or following siblings', () => {
      const result = inspect(`
        <section>
          <p></p>
          <div ngNonBindable>
            <span></span>
          </div>
          <article>
            <b></b>
          </article>
        </section>
      `)

      expect(result.names).toEqual(['span'])
    })

    it('does not propagate to ancestors', () => {
      const result = inspect(`
        <main>
          <section>
            <div ngNonBindable>
              <span></span>
            </div>
          </section>
        </main>
      `)

      expect(result.names).toEqual(['span'])
    })

    it('preserves inherited context on nested marker hosts', () => {
      const result = inspect(`
        <div ngNonBindable>
          <section ngNonBindable>
            <span></span>
          </section>
          <b></b>
        </div>
        <p></p>
      `)

      expect(result.names).toEqual(['section', 'span', 'b'])
    })

    it('handles independent non-bindable regions', () => {
      const result = inspect(`
        <div ngNonBindable>
          <span></span>
        </div>
        <p></p>
        <section ngNonBindable>
          <b></b>
        </section>
        <article></article>
      `)

      expect(result.names).toEqual(['span', 'b'])
    })

    it('distinguishes elements with identical tag names', () => {
      const result = inspect(`
        <div>
          <span></span>
          <section ngNonBindable>
            <span></span>
          </section>
          <span></span>
        </div>
      `)

      const spans = result.elements.filter(({ element }) => element.name === 'span')

      expect(spans.map(({ element }) => result.nonBindable.has(element))).toEqual([
        false,
        true,
        false,
      ])
    })

    it('does not retain context between independent calls', () => {
      const first = inspect(`
        <div ngNonBindable>
          <span></span>
        </div>
      `)

      const second = inspect(`
        <div>
          <span></span>
        </div>
      `)

      expect(first.names).toEqual(['span'])
      expect(second.names).toEqual([])
    })
  })

  describe('authored element structures', () => {
    it('propagates through SVG elements', () => {
      const result = inspect(`
        <svg ngNonBindable>
          <g>
            <circle></circle>
          </g>
        </svg>
      `)

      expect(result.names).toEqual([':svg:g', ':svg:circle'])
    })

    it('propagates across SVG foreignObject boundaries', () => {
      const result = inspect(`
        <svg ngNonBindable>
          <foreignObject>
            <div>
              <span></span>
            </div>
          </foreignObject>
        </svg>
      `)

      expect(result.names).toEqual([':svg:foreignObject', 'div', 'span'])
    })

    it('propagates through explicit Angular templates', () => {
      const result = inspect(`
        <ng-template ngNonBindable>
          <div>
            <span></span>
          </div>
        </ng-template>
        <p></p>
      `)

      expect(result.names).toEqual(['div', 'span'])
    })

    it('propagates through Angular containers', () => {
      const result = inspect(`
        <div ngNonBindable>
          <ng-container>
            <span></span>
          </ng-container>
        </div>
      `)

      expect(result.names).toEqual(['ng-container', 'span'])
    })

    it('propagates through native templates', () => {
      const result = inspect(`
        <template ngNonBindable>
          <div></div>
        </template>
      `)

      expect(result.names).toEqual(['div'])
    })

    it('handles void descendants', () => {
      const result = inspect(`
        <div ngNonBindable>
          <input>
          <img>
          <br>
        </div>
        <input>
      `)

      expect(result.names).toEqual(['input', 'img', 'br'])
    })

    it('isolates markers within control-flow branches', () => {
      const result = inspect(`
        @if (visible) {
          <div ngNonBindable>
            <span></span>
          </div>
        } @else {
          <p></p>
        }
        <article></article>
      `)

      expect(result.names).toEqual(['span'])
    })
  })

  describe('attribute resolution integration', () => {
    it('preserves host bindings while suppressing descendant bindings', () => {
      const result = inspectBindings(`
        <div ngNonBindable [title]="host">
          <span [title]="child"></span>
        </div>
        <p [title]="sibling"></p>
      `)

      expect(result).toMatchObject([
        {
          name: 'div',
          nonBindable: false,
          attributes: [
            {
              name: 'ngNonBindable',
              resolution: { status: 'static' },
            },
            {
              name: '[title]',
              resolution: {
                status: 'dynamic',
                correlation: { status: 'resolved' },
              },
            },
          ],
        },
        {
          name: 'span',
          nonBindable: true,
          attributes: [
            {
              name: '[title]',
              resolution: { status: 'static' },
            },
          ],
        },
        {
          name: 'p',
          nonBindable: false,
          attributes: [
            {
              name: '[title]',
              resolution: {
                status: 'dynamic',
                correlation: { status: 'resolved' },
              },
            },
          ],
        },
      ])
    })

    it('preserves interpolation on the marker host', () => {
      const result = inspectBindings(`
        <div ngNonBindable="{{ enabled }}">
          <span class="{{ variant }}"></span>
        </div>
      `)

      expect(result).toMatchObject([
        {
          name: 'div',
          nonBindable: false,
          attributes: [
            {
              name: 'ngNonBindable',
              resolution: {
                status: 'dynamic',
                correlation: { status: 'resolved' },
              },
            },
          ],
        },
        {
          name: 'span',
          nonBindable: true,
          attributes: [
            {
              name: 'class',
              resolution: { status: 'static' },
            },
          ],
        },
      ])
    })

    it('preserves literal Angular syntax within suppressed regions', () => {
      const result = inspectBindings(`
        <div ngNonBindable>
          <span
            class="{{ variant }}"
            [class.active]="enabled"
            (click)="save()"
            #field
            *ngIf="visible"
          ></span>
        </div>
      `)

      expect(result[1]).toMatchObject({
        name: 'span',
        nonBindable: true,
        attributes: [
          {
            name: 'class',
            resolution: { status: 'static' },
          },
          {
            name: '[class.active]',
            resolution: { status: 'static' },
          },
          {
            name: '(click)',
            resolution: { status: 'static' },
          },
          {
            name: '#field',
            resolution: { status: 'static' },
          },
          {
            name: '*ngIf',
            resolution: { status: 'static' },
          },
        ],
      })
    })

    it('does not reactivate bindings on nested marker hosts', () => {
      const result = inspectBindings(`
        <div ngNonBindable>
          <section ngNonBindable [class]="classes">
            <span [class.active]="enabled"></span>
          </section>
        </div>
      `)

      expect(result[1]).toMatchObject({
        name: 'section',
        nonBindable: true,
        attributes: [
          {
            name: 'ngNonBindable',
            resolution: { status: 'static' },
          },
          {
            name: '[class]',
            resolution: { status: 'static' },
          },
        ],
      })

      expect(result[2]).toMatchObject({
        name: 'span',
        nonBindable: true,
        attributes: [
          {
            name: '[class.active]',
            resolution: { status: 'static' },
          },
        ],
      })
    })

    it('does not suppress descendants of bound marker names', () => {
      const result = inspectBindings(`
        <div [ngNonBindable]="enabled">
          <span [class]="classes"></span>
        </div>
      `)

      expect(result[1]).toMatchObject({
        name: 'span',
        nonBindable: false,
        attributes: [
          {
            name: '[class]',
            resolution: {
              status: 'dynamic',
              correlation: { status: 'resolved' },
            },
          },
        ],
      })
    })
  })
})
