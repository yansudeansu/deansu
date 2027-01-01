import type { ExternalTemplateReference, SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { angularAdapter } from '../src/adapter.js'
import { analyzeAngularDocument } from '../src/document-analysis.js'
import { analyzeAngularExternalTemplate } from '../src/external-template-analysis.js'

const template = `<div
  class="card"
  [class]="{ active: true, card: false }"
  [class.selected]="true"
></div>`

const nativeEvidence = {
  established: ['active', 'selected'],
  possible: [],
  complete: true,
}

function componentDocument(metadata: string, uri = 'file:///components/card.ts'): SourceDocument {
  return {
    uri,
    languageId: 'typescript',
    content: `
import { Component } from '@angular/core'

@Component({ ${metadata} })
class CardComponent {}
`,
  }
}

function templateDocument(content = template): SourceDocument {
  return {
    uri: 'file:///components/card.html',
    languageId: 'html',
    content,
  }
}

function externalReference(importer: SourceDocument, index = 0): ExternalTemplateReference {
  const reference = analyzeAngularDocument(importer).externalTemplateReferences?.[index]

  if (!reference) {
    throw new Error('Expected an authored external template reference')
  }

  return reference
}

function analyzeInline(content: string, metadata = 'standalone: true, imports: []') {
  return analyzeAngularDocument(
    componentDocument(`${metadata}, template: ${JSON.stringify(content)}`),
  )
}

function analyzeNgClassInline(content: string) {
  const document = componentDocument(
    `standalone: true, imports: [NgClass], template: ${JSON.stringify(content)}`,
  )

  return analyzeAngularDocument({
    ...document,
    content: `import { NgClass } from '@angular/common'\n${document.content}`,
  })
}

describe('Contextual Angular class membership', () => {
  describe('contextual fallback and collection reference locations', () => {
    it.each([
      ['card&#160;active', 'card\u00a0active'],
      ['card&nbsp;card', 'card\u00a0card'],
      ['&nbsp;', '\u00a0'],
    ])('preserves literal non-bindable class locations for %j', (value, name) => {
      const importer = componentDocument(
        "standalone: true, imports: [], templateUrl: './card.html'",
      )
      const reference = externalReference(importer)
      const content = `<div ngNonBindable><span class="${value}"></span></div>`
      const document = templateDocument(content)
      const result = analyzeAngularExternalTemplate(document, reference, { importer })
      const start = content.indexOf(value)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.classReferences).toHaveLength(1)
      expect(result.classReferences[0]).toMatchObject({
        kind: 'static',
        name,
        component: reference.component,
        location: {
          uri: document.uri,
          range: {
            start: { offset: start },
            end: { offset: start + value.length },
          },
        },
      })
      expect(result.elements?.[0]?.children[0]?.classEvidence).toEqual({
        established: [name],
        possible: [],
        complete: true,
      })
    })

    it('retains normalized static reference locations under unknown directive scope', () => {
      const importer = componentDocument("standalone: false, templateUrl: './card.html'")
      const reference = externalReference(importer)
      const document = templateDocument('<div class="card&#160;active"></div>')
      const result = analyzeAngularExternalTemplate(document, reference, { importer })

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card', component: reference.component },
        { kind: 'static', name: 'active', component: reference.component },
      ])
      expect(
        result.classReferences.map(({ location }) => {
          expect(location.uri).toBe(document.uri)
          return document.content.slice(location.range.start.offset, location.range.end.offset)
        }),
      ).toEqual(['card', 'active'])
    })

    it.each([
      ["['active', 'selected']", ['active', 'selected']],
      ['{ active: true, selected: true }', ['active', 'selected']],
      ["['active', 'active']", ['active', 'active']],
    ] satisfies [string, string[]][])(
      'preserves owner-specific collection reference ranges for %s',
      (expression, names) => {
        const native = componentDocument(
          "standalone: true, imports: [], templateUrl: './card.html'",
          'file:///components/native.ts',
        )
        const directiveDocument = componentDocument(
          "standalone: true, imports: [NgClass], templateUrl: './card.html'",
          'file:///components/directive.ts',
        )
        const directive = {
          ...directiveDocument,
          content: `import { NgClass } from '@angular/common'\n${directiveDocument.content}`,
        }
        const unknown = componentDocument(
          "standalone: false, templateUrl: './card.html'",
          'file:///components/unknown.ts',
        )
        const document = templateDocument(`<div [class]="${expression}" ngClass=""></div>`)
        const expressionStart = document.content.indexOf(expression)

        for (const [importer, scope] of [
          [native, 'native'],
          [directive, 'directive'],
          [unknown, 'unknown'],
        ] as const) {
          const reference = externalReference(importer)
          const result = analyzeAngularExternalTemplate(document, reference, { importer })

          expect(result.status).toBe('complete')
          expect(result.diagnostics).toEqual([])

          for (const classReference of result.classReferences) {
            expect(classReference.component).toEqual(reference.component)
            expect(classReference.location.uri).toBe(document.uri)
          }

          const named = result.classReferences.filter(
            (classReference) => classReference.kind !== 'unresolved',
          )
          const unresolved = result.classReferences.filter(
            (classReference) => classReference.kind === 'unresolved',
          )

          expect(named).toMatchObject(
            scope === 'directive'
              ? []
              : names.map((name) => ({
                  kind: scope === 'native' ? 'static' : 'possible',
                  name,
                })),
          )
          expect(named).toHaveLength(scope === 'directive' ? 0 : names.length)

          let cursor = expressionStart

          for (const [index, classReference] of named.entries()) {
            const name = names[index]

            if (name === undefined) {
              throw new Error('Unexpected named class reference')
            }
            const start = document.content.indexOf(name, cursor)
            const end = start + name.length

            expect(start).toBeGreaterThanOrEqual(cursor)
            expect(classReference.location.range).toMatchObject({
              start: { offset: start },
              end: { offset: end },
            })

            cursor = end
          }

          if (scope === 'native') {
            expect(unresolved).toEqual([])
          } else {
            expect(unresolved).toHaveLength(1)
            expect(unresolved[0]).toMatchObject({
              kind: 'unresolved',
              expression,
              location: {
                uri: document.uri,
                range: {
                  start: { offset: expressionStart },
                  end: { offset: expressionStart + expression.length },
                },
              },
            })
          }
        }
      },
    )
  })

  describe('accumulated static class attributes', () => {
    it.each([
      ['class="card" class="active"', ['card', 'active']],
      ['class="card&nbsp;active" class="selected"', ['card', 'active', 'selected']],
      ['class="selected" class="card&#160;active"', ['selected', 'card', 'active']],
      ['class="card" class="card"', ['card', 'card']],
      ['class="card&nbsp;card" class="card"', ['card', 'card', 'card']],
      ['class="" class="card"', ['card']],
      ['class="card" class=""', ['card']],
      ['class="&nbsp;" class="card"', ['card']],
      ['class="" class=""', []],
      ['class="&nbsp;" class="&#8195;"', []],
    ] satisfies [string, string[]][])(
      'preserves accumulated membership and authored locations for %s',
      (attributes, names) => {
        const importer = componentDocument(
          "standalone: true, imports: [], templateUrl: './card.html'",
        )
        const reference = externalReference(importer)
        const content = `<div ${attributes}></div>`
        const document = templateDocument(content)
        const result = analyzeAngularExternalTemplate(document, reference, { importer })

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.classReferences).toHaveLength(names.length)

        let cursor = 0

        for (const [index, classReference] of result.classReferences.entries()) {
          const name = names[index]

          if (name === undefined) {
            throw new Error('Unexpected accumulated class reference')
          }

          const start = content.indexOf(name, cursor)
          const end = start + name.length

          expect(start).toBeGreaterThanOrEqual(cursor)
          expect(classReference).toMatchObject({
            kind: 'static',
            name,
            component: reference.component,
            location: {
              uri: document.uri,
              range: {
                start: { offset: start },
                end: { offset: end },
              },
            },
          })

          cursor = end
        }

        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: [...new Set(names)],
          possible: [],
          complete: true,
        })

        expect(analyzeInline(content).elements?.[0]?.classEvidence).toEqual(
          result.elements?.[0]?.classEvidence,
        )
      },
    )

    it.each([
      [`<div class="card" class="active" [class]="{ card: false }"></div>`, ['active']],
      [`<div class="card" class="active" [class.active]="false"></div>`, ['card']],
      [`<div class="card" class="active" [class]="null"></div>`, ['card', 'active']],
      [
        `<div class="card" class="active" [class]="{ card: false }" [class.card]="true"></div>`,
        ['card', 'active'],
      ],
      [`<div class="card" class="active" [attr.class]="'selected'"></div>`, ['selected']],
    ] satisfies [string, string[]][])(
      'resolves native overrides of accumulated classes for %s',
      (content, established) => {
        const result = analyzeInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual([])
        expect(evidence?.complete).toBe(true)
      },
    )

    it.each([
      [`<div class="card" class="active" ngClass=""></div>`, ['card', 'active']],
      [
        `<div class="card" class="active" [class]="'selected'" ngClass=""></div>`,
        ['card', 'active', 'selected'],
      ],
      [`<div class="card" class="active" [ngClass]="{ card: false }"></div>`, ['active']],
      [
        `<div class="card&nbsp;active" class="selected" [ngClass]="{ active: false }"></div>`,
        ['card', 'selected'],
      ],
      [`<div class="" class="card" [class]="42" ngClass=""></div>`, ['card', '42']],
      [
        `<div class="card" class="active" class="{{ 'selected' }}" ngClass=""></div>`,
        ['card', 'active', 'selected'],
      ],
    ] satisfies [string, string[]][])(
      'resolves accumulated classes with NgClass for %s',
      (content, established) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual([])
        expect(evidence?.complete).toBe(true)
      },
    )

    it('preserves accumulated static membership under unknown directive scope', () => {
      const result = analyzeInline(
        '<div class="card&nbsp;active" class="selected"></div>',
        'standalone: false',
      )

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: ['card', 'active', 'selected'],
        possible: [],
        complete: true,
      })
    })

    it.each([
      ['class="card" class="active"', ['card', 'active']],
      ['class="card&nbsp;active" class="selected"', ['card\u00a0active', 'selected']],
    ] satisfies [string, string[]][])(
      'preserves conservative literal fallback for non-bindable duplicates: %s',
      (attributes, possible) => {
        const result = analyzeInline(`<div ngNonBindable><span ${attributes}></span></div>`)

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.elements?.[0]?.children[0]?.classEvidence).toEqual({
          established: [],
          possible,
          complete: false,
        })
      },
    )
  })

  describe('compiler-normalized static class reference locations', () => {
    it.each([
      ['card active', ['card', 'active']],
      ['card&nbsp;active', ['card', 'active']],
      ['card&#160;active', ['card', 'active']],
      ['card&#xA0;active', ['card', 'active']],
      ['card&#8195;active', ['card', 'active']],
      ['card&#9;active', ['card', 'active']],
      ['card&#10;active', ['card', 'active']],
      ['card&nbsp;card', ['card', 'card']],
      ['&nbsp;card&nbsp;', ['card']],
      ['&nbsp;', []],
      ['&#8195;', []],
      ['', []],
    ] satisfies [string, string[]][])(
      'preserves authored locations for static class value %j',
      (value, names) => {
        const importer = componentDocument(
          "standalone: true, imports: [], templateUrl: './card.html'",
        )
        const reference = externalReference(importer)
        const content = `<div class="${value}"></div>`
        const document = templateDocument(content)
        const result = analyzeAngularExternalTemplate(document, reference, {
          importer,
        })

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])

        const references = result.classReferences ?? []

        expect(references).toHaveLength(names.length)

        let cursor = content.indexOf(value, '<div class="'.length)

        for (const [index, name] of names.entries()) {
          const start = content.indexOf(name, cursor)
          const end = start + name.length

          expect(start).toBeGreaterThanOrEqual(cursor)
          expect(references[index]).toMatchObject({
            kind: 'static',
            name,
            component: reference.component,
            location: {
              uri: document.uri,
              range: {
                start: { offset: start },
                end: { offset: end },
              },
            },
          })

          cursor = end
        }

        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: [...new Set(names)],
          possible: [],
          complete: true,
        })
      },
    )
  })

  describe('intercepted interpolation with a static prefix', () => {
    it.each([
      [
        `<div class="card" class="{{ enabled ? 'card active' : 'inactive' }}" ngClass=""></div>`,
        ['card'],
        ['active', 'inactive'],
      ],
      [
        `<div class="{{ enabled ? 'card active' : 'inactive' }}" class="card" ngClass=""></div>`,
        ['card'],
        ['active', 'inactive'],
      ],
      [`<div class="card" class="{{ enabled ? 'card' : '' }}" ngClass=""></div>`, ['card'], []],
      [`<div class="card" class="{{ enabled ? '' : 'card' }}" ngClass=""></div>`, ['card'], []],
      [`<div class="card" class="{{ 'card active' }}" ngClass=""></div>`, ['card', 'active'], []],
      [`<div class="card" class="{{ '' }}" ngClass=""></div>`, ['card'], []],
      [
        `<div class="card&nbsp;selected" class="{{ enabled ? 'card active' : 'inactive' }}" ngClass=""></div>`,
        ['card', 'selected'],
        ['active', 'inactive'],
      ],
      [
        `<div class="" class="{{ enabled ? 'active' : 'inactive' }}" ngClass=""></div>`,
        [],
        ['active', 'inactive'],
      ],
      [
        `<div class="card" class="{{ enabled ? 'card active' : 'inactive' }}" [ngClass]="{ card: false }"></div>`,
        [],
        ['active', 'inactive'],
      ],
      [
        `<div class="card" class="{{ enabled ? 'card active' : 'inactive' }}" [ngClass]="{ active: true }"></div>`,
        ['card', 'active'],
        ['inactive'],
      ],
      [
        `<div class="card" class="{{ enabled ? 'card active' : 'inactive' }}" [ngClass]="{ active: false }"></div>`,
        ['card'],
        ['inactive'],
      ],
    ] satisfies [string, string[], string[]][])(
      'preserves additive prefix and directive semantics for %s',
      (content, established, possible) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
        expect(evidence?.possible).toHaveLength(possible.length)
        expect(evidence?.complete).toBe(true)
      },
    )

    it('preserves prefix candidates when interpolation is incomplete', () => {
      const result = analyzeNgClassInline(
        `<div class="card" class="{{ variant }}" ngClass=""></div>`,
      )
      const evidence = result.elements?.[0]?.classEvidence

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(evidence?.complete).toBe(false)
      expect([...(evidence?.established ?? []), ...(evidence?.possible ?? [])]).toContain('card')
    })
  })

  describe('contextual collection reference interpretations', () => {
    it.each([
      ["['active', 'selected']", ['active', 'selected']],
      ['{ active: true, selected: true }', ['active', 'selected']],
      ['{ active: true, selected: false }', ['active']],
      ["(['active'])", ['active']],
      ["['active selected']", ['active', 'selected']],
      ["['active', 'active']", ['active', 'active']],
    ] satisfies [string, string[]][])(
      'distinguishes collection reference interpretations for %s',
      (expression, names) => {
        const content = `<div [class]="${expression}" ngClass=""></div>`
        const native = analyzeInline(content)
        const intercepted = analyzeNgClassInline(content)
        const unknown = analyzeInline(content, 'standalone: false')

        for (const result of [native, intercepted, unknown]) {
          expect(result.status).toBe('complete')
          expect(result.diagnostics).toEqual([])

          for (const reference of result.classReferences) {
            expect(reference.component).toBeDefined()
            expect(reference.component).toEqual(result.elements?.[0]?.component)
          }
        }

        expect(native.classReferences).toMatchObject(
          names.map((name) => ({ kind: 'static', name })),
        )

        expect(intercepted.classReferences).toMatchObject([{ kind: 'unresolved' }])

        expect(
          unknown.classReferences.filter((reference) => reference.kind !== 'unresolved'),
        ).toMatchObject(names.map((name) => ({ kind: 'possible', name })))

        expect(
          unknown.classReferences.filter((reference) => reference.kind === 'unresolved'),
        ).toHaveLength(1)
      },
    )

    it.each([
      ["['active', 'selected']", ['active', 'selected']],
      ['{ active: true, selected: true }', ['active', 'selected']],
      ['{ active: true, selected: false }', ['active']],
      ["(['active'])", ['active']],
      ["['active selected']", ['active', 'selected']],
      ["['active', 'active']", ['active', 'active']],
    ] satisfies [string, string[]][])(
      'retains explicit NgClass collection references for %s',
      (expression, names) => {
        const content = `<div [ngClass]="${expression}"></div>`
        const directive = analyzeNgClassInline(content)
        const unknown = analyzeInline(content, 'standalone: false')
        const native = analyzeInline(content)

        for (const result of [directive, unknown, native]) {
          expect(result.status).toBe('complete')
          expect(result.diagnostics).toEqual([])
        }

        expect(directive.classReferences).toMatchObject(
          names.map((name) => ({ kind: 'static', name })),
        )

        expect(unknown.classReferences).toMatchObject(
          names.map((name) => ({ kind: 'possible', name })),
        )

        expect(native.classReferences).toEqual([])
      },
    )

    it.each([
      ["['active', 'selected']", ['active,selected']],
      ['{ active: true }', ['[object', 'Object]']],
      ["['active']", ['active']],
      ["['active selected']", ['active', 'selected']],
    ] satisfies [string, string[]][])(
      'retains converted membership independently of references for %s',
      (expression, names) => {
        const result = analyzeNgClassInline(
          `<div class="card" [class]="${expression}" ngClass=""></div>`,
        )

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.classReferences).toMatchObject([
          { kind: 'static', name: 'card' },
          { kind: 'unresolved' },
        ])

        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: ['card', ...names],
          possible: [],
          complete: true,
        })
      },
    )
  })

  describe('unknown-scope class input alternatives', () => {
    it.each([
      [`<div [class]="'active'"></div>`, ['active']],
      [
        `<div [class]="'active\u00a0selected'"></div>`,
        ['active\u00a0selected', 'active', 'selected'],
      ],
      [
        `<div class="card" [class]="'active\u2003selected'"></div>`,
        ['card', 'active\u2003selected', 'active', 'selected'],
      ],
      [
        `<div class="card" [class]="['active', 'selected']"></div>`,
        ['card', 'active', 'selected', 'active,selected'],
      ],
      [
        `<div class="card" [class]="{ active: true }"></div>`,
        ['card', 'active', '[object', 'Object]'],
      ],
      [`<div class="card" [class]="{ active: false }"></div>`, ['card', '[object', 'Object]']],
      [`<div class="card" [class]="42"></div>`, ['card', '42']],
      [`<div class="card" [class]="true"></div>`, ['card', 'true']],
      [`<div class="card" [class]="false"></div>`, ['card']],
      [`<div class="card" [class]="null"></div>`, ['card']],
      [`<div [class]="['active', 'selected']"></div>`, ['active', 'selected']],
      [`<div [class]="{ active: true }"></div>`, ['active']],
      [`<div [class]="42"></div>`, []],
      [`<div class="" [class]="['active', 'selected']"></div>`, ['active', 'selected']],
      [
        `<div class="card" [class]="enabled ? ['active', 'selected'] : 'inactive'"></div>`,
        ['card', 'active', 'selected', 'active,selected', 'inactive'],
      ],
      [
        `<div class="card" [class]="true ? ['active', 'selected'] : 'inactive'"></div>`,
        ['card', 'active', 'selected', 'active,selected'],
      ],
      [
        `<div class="active&#160;selected {{ variant }}"></div>`,
        ['active\u00a0selected', 'active', 'selected'],
      ],
      [`<div class="{{ enabled ? 'active' : 'inactive' }}"></div>`, ['active', 'inactive']],
      [`<div class="card" [class]="variant"></div>`, ['card']],
      [
        `<div class="card" [class]="['active', 'selected']" [class.large]="true"></div>`,
        ['card', 'active', 'selected', 'active,selected', 'large'],
      ],
    ] satisfies [string, string[]][])(
      'preserves alternative membership candidates for %s',
      (content, possible) => {
        const result = analyzeInline(content, 'standalone: false')
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual([])
        expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
        expect(evidence?.possible).toHaveLength(possible.length)
        expect(evidence?.complete).toBe(false)
      },
    )
  })

  describe('contextual dynamic NgClass references', () => {
    it.each([
      `[ngClass]="'card'"`,
      `bind-ngClass="'card'"`,
      `ngClass="{{ 'card' }}"`,
      `[ngClass]="['card']"`,
      `[ngClass]="{ card: true }"`,
    ])('respects directive applicability for %s', (attribute) => {
      const content = `<div ${attribute}></div>`

      const directive = analyzeNgClassInline(content)
      const unknown = analyzeInline(content, 'standalone: false')
      const native = analyzeInline(content)

      for (const result of [directive, unknown, native]) {
        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
      }

      expect(directive.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])

      expect(unknown.classReferences).toMatchObject([{ kind: 'possible', name: 'card' }])

      expect(native.classReferences).toEqual([])
    })

    it.each(['[ngClass]="variant"', 'bind-ngClass="variant"', 'ngClass="{{ variant }}"'])(
      'preserves unresolved directive evidence for %s',
      (attribute) => {
        const content = `<div ${attribute}></div>`

        const directive = analyzeNgClassInline(content)
        const unknown = analyzeInline(content, 'standalone: false')
        const native = analyzeInline(content)

        for (const result of [directive, unknown, native]) {
          expect(result.status).toBe('complete')
          expect(result.diagnostics).toEqual([])
        }

        expect(directive.classReferences).toMatchObject([{ kind: 'unresolved' }])

        expect(unknown.classReferences).toMatchObject([{ kind: 'unresolved' }])

        expect(native.classReferences).toEqual([])
      },
    )

    it('preserves possible references from conditional directive expressions', () => {
      const content = `<div [ngClass]="enabled ? 'card' : 'active'"></div>`

      for (const result of [
        analyzeNgClassInline(content),
        analyzeInline(content, 'standalone: false'),
      ]) {
        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.classReferences).toMatchObject([
          { kind: 'possible', name: 'card' },
          { kind: 'possible', name: 'active' },
        ])
      }

      expect(analyzeInline(content).classReferences).toEqual([])
    })

    it('ignores dynamic directive references in non-bindable descendants', () => {
      const result = analyzeNgClassInline(
        `<div ngNonBindable><span [ngClass]="'card'"></span></div>`,
      )

      expect(result.status).toBe('complete')
      expect(result.classReferences).toEqual([])
    })
  })

  describe('contextual static NgClass references', () => {
    it('isolates static directive references across shared external template owners', () => {
      const importer: SourceDocument = {
        uri: 'file:///components/shared.ts',
        languageId: 'typescript',
        content: `
import { Component } from '@angular/core'
import { NgClass } from '@angular/common'

@Component({
  standalone: true,
  imports: [],
  templateUrl: './card.html',
})
class NativeComponent {}

@Component({
  standalone: true,
  imports: [NgClass],
  templateUrl: './card.html',
})
class DirectiveComponent {}

@Component({
  standalone: false,
  templateUrl: './card.html',
})
class UnknownComponent {}
`,
      }

      const document = templateDocument('<div ngClass="c&#97;rd&#160;active card"></div>')

      const references = [0, 1, 2].map((index) => externalReference(importer, index))

      const results = references.map((reference) =>
        analyzeAngularExternalTemplate(document, reference, { importer }),
      )

      expect(new Set(references.map(({ component }) => JSON.stringify(component))).size).toBe(3)

      for (const result of results) {
        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
      }

      expect(results[0]?.classReferences).toEqual([])

      for (const [index, kind] of [
        [1, 'static'],
        [2, 'possible'],
      ] as const) {
        const result = results[index]
        const owner = references[index]?.component

        expect(owner).toBeDefined()
        expect(result?.classReferences).toMatchObject(
          ['card', 'active', 'card'].map((name) => ({
            kind,
            name,
            component: owner,
          })),
        )

        expect(
          result?.classReferences.map(({ location }) => {
            expect(location.uri).toBe(document.uri)

            return document.content.slice(location.range.start.offset, location.range.end.offset)
          }),
        ).toEqual(['c&#97;rd', 'active', 'card'])
      }

      expect(results[1]?.classReferences.map(({ location }) => location)).toEqual(
        results[2]?.classReferences.map(({ location }) => location),
      )
    })

    it('preserves possible directive references without importer evidence', () => {
      const importer = componentDocument(
        "standalone: true, imports: [], templateUrl: './card.html'",
      )
      const reference = externalReference(importer)
      const document = templateDocument('<div ngClass="card"></div>')

      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.classReferences).toMatchObject([
        {
          kind: 'possible',
          name: 'card',
          component: reference.component,
        },
      ])

      expect(
        result.classReferences.map(({ location }) => {
          expect(location.uri).toBe(document.uri)

          return document.content.slice(location.range.start.offset, location.range.end.offset)
        }),
      ).toEqual(['card'])
    })

    it.each([
      ['card active', ['card', 'active']],
      ['card card', ['card', 'card']],
      ['card&#160;active', ['card', 'active']],
      ['card&#32;active', ['card', 'active']],
      ['c&#97;rd', ['card']],
      ['card&amp;surface', ['card&surface']],
      ['&#x1F3A8;card', ['🎨card']],
      ['&#160;', []],
      ['', []],
    ] satisfies [string, string[]][])(
      'extracts static directive references from %j',
      (value, names) => {
        const result = analyzeNgClassInline(`<div ngClass="${value}"></div>`)

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.classReferences).toEqual(
          names.map((name) =>
            expect.objectContaining({
              kind: 'static',
              name,
              component: result.elements?.[0]?.component,
            }),
          ),
        )
      },
    )

    it('preserves possible references when directive scope is unknown', () => {
      const result = analyzeInline('<div ngClass="card active"></div>', 'standalone: false')

      expect(result.status).toBe('complete')
      expect(result.classReferences).toMatchObject([
        { kind: 'possible', name: 'card' },
        { kind: 'possible', name: 'active' },
      ])
    })

    it('ignores static NgClass values in established native scope', () => {
      const result = analyzeInline('<div ngClass="card"></div>')

      expect(result.status).toBe('complete')
      expect(result.classReferences).toEqual([])
    })

    it('ignores NgClass values in non-bindable descendants', () => {
      const result = analyzeNgClassInline('<div ngNonBindable><span ngClass="card"></span></div>')

      expect(result.status).toBe('complete')
      expect(result.classReferences).toEqual([])
    })

    it('preserves authored locations and repeated directive tokens', () => {
      const document = componentDocument(
        `standalone: true, imports: [NgClass], template: ${JSON.stringify(
          '<div ngClass="c&#97;rd&#160;card"></div>',
        )}`,
      )
      const importer = {
        ...document,
        content: `import { NgClass } from '@angular/common'\n${document.content}`,
      }
      const result = analyzeAngularDocument(importer)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'static', name: 'card' },
      ])

      expect(
        result.classReferences.map(({ location, component }) => {
          expect(location.uri).toBe(importer.uri)
          expect(component).toBeDefined()
          expect(component).toEqual(result.elements?.[0]?.component)

          return importer.content.slice(location.range.start.offset, location.range.end.offset)
        }),
      ).toEqual(['c&#97;rd', 'card'])

      expect(
        new Set(result.classReferences.map(({ location }) => location.range.start.offset)).size,
      ).toBe(2)
    })
  })

  describe('inline templates', () => {
    it.each([
      ['<div class="card&#160;active"></div>', ['card', 'active']],
      [
        '<div class="card&#160;active" [class]="\'selected\'"></div>',
        ['card', 'active', 'selected'],
      ],
      ['<div class="card&#160;active" [class]="null"></div>', ['card', 'active']],
      ['<div class="card&#160;active" [class.card]="false"></div>', ['active']],
      ['<div class="card&#160;active" [class.card]="undefined"></div>', ['card', 'active']],
      ['<div class="card&#160;active" [class]="{ card: false }"></div>', ['active']],
      ['<div class="card&#160;active" [attr.class]="\'replacement\'"></div>', ['replacement']],
      ['<div class="&#160;"></div>', []],
    ] satisfies [string, string[]][])(
      'uses compiler-normalized native static membership for %s',
      (content, established) => {
        const result = analyzeInline(content)

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.elements?.[0]?.classEvidence).toEqual({
          established,
          possible: [],
          complete: true,
        })
      },
    )

    it('preserves compiler-normalized membership with unknown directive scope', () => {
      const result = analyzeInline('<div class="card&#160;active"></div>', 'standalone: false')

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: ['card', 'active'],
        possible: [],
        complete: true,
      })
    })

    it('preserves literal membership in non-bindable descendants', () => {
      const result = analyzeInline(
        '<div ngNonBindable><span class="card&#160;active"></span></div>',
      )

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.children[0]?.classEvidence).toEqual({
        established: ['card\u00a0active'],
        possible: [],
        complete: true,
      })
    })

    it.each([
      'null',
      'undefined',
      "''",
      '[]',
      '{}',
      '(null)',
      '(undefined)',
      "true ? null : 'active'",
      "false ? 'active' : undefined",
      "null ?? ''",
      "undefined ?? ''",
    ])('preserves static membership for an empty native class map: %s', (expression) => {
      const result = analyzeInline(`<div class="card" [class]="${expression}"></div>`)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: ['card'],
        possible: [],
        complete: true,
      })
    })

    it.each(['null', 'undefined', "''", '[]', '{}'])(
      'preserves native toggle precedence over an empty class map: %s',
      (expression) => {
        const result = analyzeInline(
          `<div class="card" [class]="${expression}" [class.card]="false" [class.selected]="true"></div>`,
        )

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: ['selected'],
          possible: [],
          complete: true,
        })
      },
    )

    it('establishes native class-map and toggle precedence', () => {
      const result = analyzeInline(template)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toHaveLength(1)
      expect(result.elements?.[0]?.classEvidence).toEqual(nativeEvidence)
    })

    it.each([
      ['<div class="card" [class]="{ card: undefined }"></div>', ['card']],
      ['<div class="card" [class]="{ card: true }" [class.card]="false"></div>', []],
      ['<div class="card" [class]="{ card: false }" [class.card]="true"></div>', ['card']],
      ['<div class="card" [class]="\'active\'"></div>', ['card', 'active']],
      [
        '<div class="card" [class]="[\'active\', \'selected\']"></div>',
        ['card', 'active', 'selected'],
      ],
      ['<div class="card" [attr.class]="\'replacement\'"></div>', ['replacement']],
    ] as const)('preserves established native membership for %s', (content, established) => {
      const result = analyzeInline(content)

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established,
        possible: [],
        complete: true,
      })
    })

    it('propagates native scope through nested elements', () => {
      const result = analyzeInline(`<section>${template}</section>`)

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.children[0]?.classEvidence).toEqual(nativeEvidence)
    })

    it.each([
      'selector: "app-card"',
      'standalone: false',
      'standalone: true, imports: [OtherDirective]',
      'standalone: true, imports: dynamicImports',
    ])('preserves uncertainty for %s', (metadata) => {
      const result = analyzeInline(template, metadata)
      const evidence = result.elements?.[0]?.classEvidence

      expect(result.status).toBe('complete')
      expect(evidence?.established).toEqual([])
      expect(evidence?.possible).toEqual(expect.arrayContaining(['card', 'active', 'selected']))
      expect(evidence?.complete).toBe(false)
    })
  })

  describe('interpolation traversal budget', () => {
    function createConditionalTree(depth: number): string {
      if (depth === 0) {
        return "'active'"
      }

      const branch = createConditionalTree(depth - 1)

      return `flag ? ${branch} : ${branch}`
    }

    it.each([
      [8, true],
      [9, true],
      [10, false],
    ] as const)('bounds conditional exploration at tree depth %i', (depth, complete) => {
      const expression = createConditionalTree(depth)
      const result = analyzeInline(`<div class="card {{ ${expression} }}"></div>`)
      const evidence = result.elements?.[0]?.classEvidence

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(evidence?.complete).toBe(complete)
      expect(evidence?.established).toContain('card')

      if (complete) {
        expect(evidence?.established).toEqual(['card', 'active'])
        expect(evidence?.possible).toEqual([])
      }
    })
  })

  describe('conditional interpolation alternatives', () => {
    describe.each([
      ['native', 'class', false],
      ['directive', 'ngClass', true],
      ['intercepted', 'class', true],
      ['replacement', 'attr.class', false],
    ] as const)('%s interpolation', (mode, attribute, directiveScope) => {
      function analyze(value: string) {
        const directiveMarker = mode === 'intercepted' ? ' ngClass=""' : ''
        const template = `<div ${attribute}="${value}"${directiveMarker}></div>`

        return directiveScope ? analyzeNgClassInline(template) : analyzeInline(template)
      }

      it.each([
        ["card {{ enabled ? 'active' : 'inactive' }}", ['card'], ['active', 'inactive']],
        ["{{ enabled ? 'card active' : 'card inactive' }}", ['card'], ['active', 'inactive']],
        ["card-{{ enabled ? 'active' : 'inactive' }}", [], ['card-active', 'card-inactive']],
        ["{{ enabled ? 'card' : 'card' }}", ['card'], []],
        ["{{ true ? 'card' : unknown }}", ['card'], []],
        ["{{ false ? unknown : 'card' }}", ['card'], []],
        ["{{ null ?? 'card' }}", ['card'], []],
        ["{{ false && 'card' }}", ['false'], []],
        ["{{ 'card' || unknown }}", ['card'], []],
        ["card {{ enabled ? 'active' : null }}", ['card'], ['active']],
        [
          "card {{ enabled ? 'active' : 'inactive' }} {{ selected ? 'large' : 'small' }}",
          ['card'],
          ['active', 'inactive', 'large', 'small'],
        ],
        [
          "{{ enabled ? 'card' : 'panel' }}-{{ selected ? 'large' : 'small' }}",
          [],
          ['card-large', 'card-small', 'panel-large', 'panel-small'],
        ],
      ] satisfies [string, string[], string[]][])(
        'establishes bounded alternatives for %s',
        (value, established, possible) => {
          const result = analyze(value)
          const evidence = result.elements?.[0]?.classEvidence

          expect(result.status).toBe('complete')
          expect(result.diagnostics).toEqual([])
          expect(evidence?.established).toEqual(expect.arrayContaining(established))
          expect(evidence?.established).toHaveLength(established.length)
          expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
          expect(evidence?.possible).toHaveLength(possible.length)
          expect(evidence?.complete).toBe(true)
        },
      )

      it('preserves uncertainty for an unresolved alternative', () => {
        const result = analyze("card {{ enabled ? 'active' : unknown }}")

        expect(result.status).toBe('complete')
        expect(result.elements?.[0]?.classEvidence?.complete).toBe(false)
      })

      it.each([5, 6])('bounds expansion across %i independent conditional fragments', (count) => {
        const fragments = Array.from(
          { length: count },
          (_, index) => `{{ flag${index} ? 'active${index}' : 'inactive${index}' }}`,
        )

        const result = analyze(`card ${fragments.join(' ')}`)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.complete).toBe(count === 5)
        expect([...(evidence?.established ?? []), ...(evidence?.possible ?? [])]).toContain('card')

        if (count === 5) {
          expect(evidence?.established).toEqual(['card'])
          expect(evidence?.possible).toHaveLength(10)
        }
      })
    })
  })

  describe('contextual class interpolation', () => {
    it.each([
      ['<div class="card {{ \'active\' }}"></div>', ['card', 'active']],
      ['<div class="card-{{ \'active\' }}"></div>', ['card-active']],
      ['<div class="card {{ null }}"></div>', ['card']],
      ['<div class="card {{ undefined }}"></div>', ['card']],
      ['<div class="card {{ 42 }}"></div>', ['card', '42']],
      ['<div class="card {{ false }}"></div>', ['card', 'false']],
      ['<div class="card {{ \'active\' }}" [class.card]="false"></div>', ['active']],
      [
        '<div class="card" attr.class="replacement {{ \'active\' }}"></div>',
        ['replacement', 'active'],
      ],
      ['<div class="card" attr.class="{{ null }}"></div>', []],
      ['<div class="card" attr.class="{{ undefined }}"></div>', []],
    ] satisfies [string, string[]][])(
      'establishes native interpolation membership for %s',
      (content, established) => {
        const result = analyzeInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual([])
        expect(evidence?.complete).toBe(true)
      },
    )

    it.each([
      ['<div ngClass="card {{ \'active\' }}"></div>', ['card', 'active']],
      ['<div ngClass="card-{{ \'active\' }}"></div>', ['card-active']],
      ['<div ngClass="card&#160;{{ \'active\' }}"></div>', ['card', 'active']],
      ['<div ngClass="card {{ null }}"></div>', ['card']],
      ['<div ngClass="card {{ 42 }}"></div>', ['card', '42']],
      [
        '<div class="card {{ \'active\' }}" ngClass="selected"></div>',
        ['card', 'active', 'selected'],
      ],
      ['<div class="card {{ \'active\' }}" [ngClass]="{ card: false }"></div>', ['active']],
      [
        '<div class="card {{ \'active\' }}" ngClass="" [class.selected]="true"></div>',
        ['card', 'active', 'selected'],
      ],
    ] satisfies [string, string[]][])(
      'establishes directive interpolation membership for %s',
      (content, established) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual([])
        expect(evidence?.complete).toBe(true)
      },
    )

    it.each([
      '<div class="card {{ variant }} active"></div>',
      '<div class="card {{ variant }} active" ngClass=""></div>',
      '<div ngClass="card {{ variant }} active"></div>',
    ])('retains independent tokens with unresolved interpolation for %s', (content) => {
      const result = content.includes('ngClass')
        ? analyzeNgClassInline(content)
        : analyzeInline(content)

      const evidence = result.elements?.[0]?.classEvidence

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(evidence?.complete).toBe(false)
      expect([...(evidence?.established ?? []), ...(evidence?.possible ?? [])]).toEqual(
        expect.arrayContaining(['card', 'active']),
      )
    })
  })

  describe('established NgClass scope', () => {
    it.each([
      ['<div class="card&#160;active" ngClass=""></div>', ['card', 'active']],
      ['<div class="card&#160;active" ngClass="selected"></div>', ['card', 'active', 'selected']],
      ['<div class="card&#160;active" [ngClass]="{ card: false }"></div>', ['active']],
      [
        '<div class="card&#160;active" ngClass="" [class.card]="undefined"></div>',
        ['card', 'active'],
      ],
      [
        '<div class="card&#160;active" ngClass="" [class.card]="false"></div>',
        ['active'],
        ['card'],
      ],
      ['<div class="card&#160;active" ngClass="" [class.active]="true"></div>', ['card', 'active']],
    ] satisfies [string, string[], string[]?][])(
      'uses compiler-normalized static membership for %s',
      (content, established, possible = []) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
        expect(evidence?.possible).toHaveLength(possible.length)
        expect(evidence?.complete).toBe(true)
      },
    )

    it.each([
      ['<div ngClass="active"></div>', ['active']],
      ['<div class="card" ngClass="active"></div>', ['card', 'active']],
      ['<div ngClass="active active"></div>', ['active']],
      ['<div ngClass="active&#160;selected"></div>', ['active', 'selected']],
      ['<div ngClass="active&#9;selected"></div>', ['active', 'selected']],
      ['<div class="card" ngClass=""></div>', ['card']],
      ['<div ngClass></div>', []],
      ['<div [ngClass]="\'active selected\'"></div>', ['active', 'selected']],
      ["<div [ngClass]=\"['active', 'selected']\"></div>", ['active', 'selected']],
      ['<div [ngClass]="{ active: true, hidden: false }"></div>', ['active']],
      ['<div class="card" [ngClass]="{ card: false }"></div>', []],
      ['<div class="card" [ngClass]="{ card: true }"></div>', ['card']],
      ['<div ngClass="active" [class]="\'selected\'"></div>', ['selected', 'active']],
      [
        '<div class="card" [class]="\'selected\'" [ngClass]="\'active\'"></div>',
        ['card', 'selected', 'active'],
      ],
      ['<div class="card" [class]="\'selected\'" [ngClass]="{ card: false }"></div>', ['selected']],
      ['<div [ngClass]="\'active\'" [class.selected]="true"></div>', ['active', 'selected']],
      ['<div [ngClass]="\'active\'" [class.active]="true"></div>', ['active']],
      ['<div class="card" [ngClass]="{ card: false }" [class.card]="false"></div>', []],
      [
        '<div class="card" [ngClass]="\'active\'" [class.card]="undefined"></div>',
        ['card', 'active'],
      ],
    ] satisfies [string, string[]][])('establishes membership for %s', (content, established) => {
      const result = analyzeNgClassInline(content)
      const evidence = result.elements?.[0]?.classEvidence

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toHaveLength(1)
      expect(evidence?.established).toEqual(expect.arrayContaining(established))
      expect(evidence?.established).toHaveLength(established.length)
      expect(evidence?.possible).toEqual([])
      expect(evidence?.complete).toBe(true)
    })

    it.each([
      ['<div [ngClass]="\'card\'" [class.card]="false"></div>', [], ['card']],
      ['<div [ngClass]="{ card: false }" [class.card]="true"></div>', [], ['card']],
      ['<div [ngClass]="\'card\'" [class.card]="undefined"></div>', [], ['card']],
      ['<div class="card" [ngClass]="{ \'card active\': false }"></div>', [], ['card']],
      [
        '<div class="card" [ngClass]="{ \'card active\': false, selected: true }"></div>',
        ['selected'],
        ['card'],
      ],
    ] satisfies [string, string[], string[]][])(
      'preserves competing membership evidence for %s',
      (content, established, possible) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
        expect(evidence?.possible).toHaveLength(possible.length)
        expect(evidence?.complete).toBe(true)
      },
    )

    it('does not intercept native class bindings on unrelated elements', () => {
      const result = analyzeNgClassInline(template)

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual(nativeEvidence)
    })

    it('resolves directive applicability independently for nested elements', () => {
      const result = analyzeNgClassInline(`<section ngClass="outer">${template}</section>`)

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: ['outer'],
        possible: [],
        complete: true,
      })
      expect(result.elements?.[0]?.children[0]?.classEvidence).toEqual(nativeEvidence)
    })
  })

  describe('static directive inputs', () => {
    it.each([
      ['<div ngClass="active"></div>', ['active']],
      ['<div class="card" ngClass="active"></div>', ['card', 'active']],
      ['<div ngClass="active selected"></div>', ['active', 'selected']],
      ['<div ngClass="active active"></div>', ['active']],
      ['<div ngClass="  active  selected  "></div>', ['active', 'selected']],
      ['<div ngClass="active&#160;selected"></div>', ['active', 'selected']],
      ['<div ngClass="active&#9;selected"></div>', ['active', 'selected']],
      ['<div ngClass=""></div>', []],
      ['<div ngClass></div>', []],
    ] satisfies [string, string[]][])(
      'preserves static directive candidates with unknown scope for %s',
      (content, possible) => {
        const result = analyzeInline(content, 'standalone: false')

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: [],
          possible: expect.arrayContaining(possible),
          complete: false,
        })
        expect(result.elements?.[0]?.classEvidence?.possible).toHaveLength(possible.length)
      },
    )

    it.each(['<div ngClass="active"></div>', '<div ngClass=""></div>', '<div ngClass></div>'])(
      'does not activate static directive inputs in native scope for %s',
      (content) => {
        const result = analyzeInline(content)

        expect(result.status).toBe('complete')
        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: [],
          possible: [],
          complete: true,
        })
      },
    )

    it('preserves native classes alongside an inactive directive attribute', () => {
      const result = analyzeInline('<div class="card" ngClass="active"></div>')

      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: ['card'],
        possible: [],
        complete: true,
      })
    })

    it.each(['ngclass="active"', 'NGCLASS="active"', 'data-ngClass="active"'])(
      'does not interpret unrelated attributes as directive inputs: %s',
      (attribute) => {
        const result = analyzeInline(`<div class="card" ${attribute}></div>`, 'standalone: false')

        expect(result.elements?.[0]?.classEvidence).toEqual({
          established: ['card'],
          possible: [],
          complete: true,
        })
      },
    )

    it('preserves literal attributes in non-bindable descendants', () => {
      const result = analyzeInline(
        '<div ngNonBindable><span class="card" ngClass="active"></span></div>',
        'standalone: false',
      )

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.children[0]?.classEvidence).toEqual({
        established: ['card'],
        possible: [],
        complete: true,
      })
    })

    it('preserves uncertainty on the non-bindable marker host', () => {
      const result = analyzeInline(
        '<div ngNonBindable class="card" ngClass="active"></div>',
        'standalone: false',
      )

      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: [],
        possible: expect.arrayContaining(['card', 'active']),
        complete: false,
      })
    })
  })

  describe('incomplete NgClass evidence', () => {
    it.each([
      ['<div class="card" [ngClass]="dynamicClasses"></div>', ['card']],
      ['<div [ngClass]="[\'active\', dynamicClass]"></div>', ['active']],
      [
        '<div class="card" [ngClass]="dynamicClasses" [class.selected]="true"></div>',
        ['card', 'selected'],
      ],
      ['<div ngClass="active" [class]="dynamicClasses"></div>', ['active']],
      ['<div class="card" ngClass="active" [class]="dynamicClasses"></div>', ['card', 'active']],
      [
        '<div class="card" [ngClass]="\'active\'" [attr.class]="\'replacement\'"></div>',
        ['card', 'active', 'replacement'],
      ],
      ['<div ngClass="active" [attr.class]="null"></div>', ['active']],
      ['<div ngClass="active" [attr.class]="dynamicClasses"></div>', ['active']],
      [
        '<div ngClass="active" [attr.class]="\'replacement\'" [class.selected]="true"></div>',
        ['active', 'replacement', 'selected'],
      ],
    ] satisfies [string, string[]][])(
      'retains known candidates without claiming completeness for %s',
      (content, possible) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual([])
        expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
        expect(evidence?.possible).toHaveLength(possible.length)
        expect(evidence?.complete).toBe(false)
      },
    )

    it.each([
      ["<div [ngClass]=\"enabled ? 'active' : 'selected'\"></div>", [], ['active', 'selected']],
      [
        '<div class="card" [ngClass]="enabled ? \'active\' : \'selected\'"></div>',
        ['card'],
        ['active', 'selected'],
      ],
      ['<div [ngClass]="{ active: enabled }"></div>', [], ['active']],
      ['<div [ngClass]="{ active: enabled, selected: true }"></div>', ['selected'], ['active']],
      ['<div class="card" [ngClass]="{ card: enabled }"></div>', [], ['card']],
      ['<div [ngClass]="\'active\'" [class.selected]="enabled"></div>', ['active'], ['selected']],
    ] satisfies [string, string[], string[]][])(
      'distinguishes conditional membership from incomplete coverage for %s',
      (content, established, possible) => {
        const result = analyzeNgClassInline(content)
        const evidence = result.elements?.[0]?.classEvidence

        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(evidence?.established).toEqual(expect.arrayContaining(established))
        expect(evidence?.established).toHaveLength(established.length)
        expect(evidence?.possible).toEqual(expect.arrayContaining(possible))
        expect(evidence?.possible).toHaveLength(possible.length)
        expect(evidence?.complete).toBe(true)
      },
    )
  })

  describe('external NgClass contexts', () => {
    function ngClassImporter(): SourceDocument {
      const document = componentDocument(
        "standalone: true, imports: [NgClass], templateUrl: './card.html'",
      )

      return {
        ...document,
        content: `import { NgClass } from '@angular/common'\n${document.content}`,
      }
    }

    it.each([
      '<div ngClass="active"></div>',
      '<div class="card" ngClass="active"></div>',
      '<div class="card" [ngClass]="{ card: false, active: true }"></div>',
      '<div class="card" [class]="\'selected\'" [ngClass]="\'active\'"></div>',
      '<div [ngClass]="\'active\'" [class.selected]="true"></div>',
      '<div [ngClass]="\'card\'" [class.card]="false"></div>',
      '<div class="card" [ngClass]="{ \'card active\': false }"></div>',
      '<div class="card" [ngClass]="\'active\'" [class.card]="undefined"></div>',
    ])('preserves inline and external membership equivalence for %s', (content) => {
      const importer = ngClassImporter()
      const reference = externalReference(importer)
      const external = analyzeAngularExternalTemplate(templateDocument(content), reference, {
        importer,
      })
      const inline = analyzeNgClassInline(content)

      expect(external.status).toBe('complete')
      expect(inline.status).toBe('complete')
      expect(external.diagnostics).toEqual([])
      expect(external.elements).toHaveLength(1)
      expect(external.elements?.[0]?.component).toEqual(reference.component)
      expect(external.elements?.[0]?.classEvidence).toBeDefined()
      expect(external.elements?.[0]?.classEvidence).toEqual(inline.elements?.[0]?.classEvidence)
    })

    it('preserves uncertainty without verified NgClass importer context', () => {
      const importer = ngClassImporter()
      const reference = externalReference(importer)
      const result = analyzeAngularExternalTemplate(
        templateDocument('<div class="card" ngClass="active"></div>'),
        reference,
      )

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: [],
        possible: expect.arrayContaining(['card', 'active']),
        complete: false,
      })
      expect(result.elements?.[0]?.classEvidence?.possible).toHaveLength(2)
    })

    it('isolates native, NgClass and unknown interpretations of a shared template', () => {
      const importer: SourceDocument = {
        uri: 'file:///components/shared.ts',
        languageId: 'typescript',
        content: `
import { Component } from '@angular/core'
import { NgClass } from '@angular/common'

@Component({
  standalone: true,
  imports: [],
  templateUrl: './card.html',
})
class NativeComponent {}

@Component({
  standalone: true,
  imports: [NgClass],
  templateUrl: './card.html',
})
class NgClassComponent {}

@Component({
  standalone: false,
  templateUrl: './card.html',
})
class UnknownComponent {}
`,
      }

      const document = templateDocument('<div class="card" ngClass="active"></div>')

      const references = [0, 1, 2].map((index) => externalReference(importer, index))

      const results = references.map((reference) =>
        analyzeAngularExternalTemplate(document, reference, { importer }),
      )

      expect(new Set(references.map((reference) => JSON.stringify(reference.component))).size).toBe(
        3,
      )

      for (const [index, result] of results.entries()) {
        expect(result.status).toBe('complete')
        expect(result.diagnostics).toEqual([])
        expect(result.elements).toHaveLength(1)
        expect(result.elements?.[0]?.component).toEqual(references[index]?.component)
      }

      expect(results.map((result) => result.elements?.[0]?.classEvidence)).toEqual([
        {
          established: ['card'],
          possible: [],
          complete: true,
        },
        {
          established: ['card', 'active'],
          possible: [],
          complete: true,
        },
        {
          established: [],
          possible: expect.arrayContaining(['card', 'active']),
          complete: false,
        },
      ])

      expect(results[2]?.elements?.[0]?.classEvidence?.possible).toHaveLength(2)
    })

    it('forwards established NgClass context through the framework adapter', async () => {
      const importer = ngClassImporter()
      const reference = externalReference(importer)
      const analyzer = angularAdapter.externalTemplates

      if (!analyzer) {
        throw new Error('Expected an external template analyzer')
      }

      const result = await analyzer.analyze(
        templateDocument('<div class="card" ngClass="active"></div>'),
        reference,
        { importer },
      )

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.component).toEqual(reference.component)
      expect(result.elements?.[0]?.classEvidence).toEqual({
        established: ['card', 'active'],
        possible: [],
        complete: true,
      })
    })
  })

  describe('external templates', () => {
    const metadata = "standalone: true, imports: [], templateUrl: './card.html'"

    it('establishes equivalent membership with verified importer context', () => {
      const importer = componentDocument(metadata)
      const reference = externalReference(importer)
      const result = analyzeAngularExternalTemplate(templateDocument(), reference, { importer })

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements?.[0]?.component).toEqual(reference.component)
      expect(result.elements?.[0]?.classEvidence).toEqual(nativeEvidence)
      expect(result.elements?.[0]?.classEvidence).toEqual(
        analyzeInline(template).elements?.[0]?.classEvidence,
      )
    })

    it('preserves uncertainty without importer context', () => {
      const reference = externalReference(componentDocument(metadata))
      const result = analyzeAngularExternalTemplate(templateDocument(), reference)

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toMatchObject({
        established: [],
        complete: false,
      })
    })

    it.each(['uri', 'language', 'component', 'reference', 'specifier', 'specifier-location'])(
      'rejects mismatched %s evidence',
      (mismatch) => {
        const importer = componentDocument(metadata)
        const reference = externalReference(importer)

        const contextImporter =
          mismatch === 'uri'
            ? { ...importer, uri: 'file:///other.ts' }
            : mismatch === 'language'
              ? { ...importer, languageId: 'javascript' }
              : importer

        const mismatchedReference = {
          ...reference,
          ...(mismatch === 'component' ? { component: reference.specifierLocation } : {}),
          ...(mismatch === 'reference' ? { location: reference.component } : {}),
          ...(mismatch === 'specifier' ? { specifier: './other.html' } : {}),
          ...(mismatch === 'specifier-location' ? { specifierLocation: reference.component } : {}),
        }

        const result = analyzeAngularExternalTemplate(templateDocument(), mismatchedReference, {
          importer: contextImporter,
        })

        expect(result.status).toBe('complete')
        expect(result.elements?.[0]?.classEvidence).toMatchObject({
          established: [],
          complete: false,
        })
      },
    )

    it('keeps shared external template interpretations isolated by owner', () => {
      const importer: SourceDocument = {
        uri: 'file:///components/shared.ts',
        languageId: 'typescript',
        content: `
import { Component } from '@angular/core'

@Component({
  standalone: true,
  imports: [],
  templateUrl: './card.html',
})
class NativeComponent {}

@Component({
  standalone: false,
  templateUrl: './card.html',
})
class UnknownComponent {}
`,
      }

      const document = templateDocument()
      const firstReference = externalReference(importer, 0)
      const secondReference = externalReference(importer, 1)

      const first = analyzeAngularExternalTemplate(document, firstReference, { importer })
      const second = analyzeAngularExternalTemplate(document, secondReference, { importer })

      expect(first.status).toBe('complete')
      expect(second.status).toBe('complete')
      expect(firstReference.component).not.toEqual(secondReference.component)
      expect(first.elements?.[0]?.component).toEqual(firstReference.component)
      expect(second.elements?.[0]?.component).toEqual(secondReference.component)
      expect(first.elements?.[0]?.classEvidence).toEqual(nativeEvidence)
      expect(second.elements?.[0]?.classEvidence).toMatchObject({
        established: [],
        complete: false,
      })
    })

    it('forwards importer context through the framework adapter', async () => {
      const importer = componentDocument(metadata)
      const reference = externalReference(importer)
      const analyzer = angularAdapter.externalTemplates

      if (!analyzer) {
        throw new Error('Expected an external template analyzer')
      }

      const result = await analyzer.analyze(templateDocument(), reference, { importer })

      expect(result.status).toBe('complete')
      expect(result.elements?.[0]?.classEvidence).toEqual(nativeEvidence)
    })
  })
})
