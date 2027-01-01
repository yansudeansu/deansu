import * as compiler from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { analyzeTemplate } from '../src/template-analysis.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
} from '../src/template-source-mapping.js'

function external(content: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content,
  }

  return createExternalTemplateSource(document)
}

vi.mock('@angular/compiler', async (importOriginal) => {
  const actual = await importOriginal<typeof compiler>()

  return {
    ...actual,
    parseTemplate: vi.fn(actual.parseTemplate),
  }
})

afterEach(() => {
  vi.mocked(compiler.parseTemplate).mockReset()
  vi.restoreAllMocks()
})

describe('analyzeTemplate', () => {
  describe('empty templates', () => {
    it.each(['', '  \n  ', '<!-- comment -->', 'Plain text', '{{ value }}'])(
      'returns empty evidence for %j',
      (content) => {
        expect(analyzeTemplate(external(content))).toEqual({
          status: 'complete',
          elements: [],
          classReferences: [],
          componentReferences: [],
          inlineStyles: [],
          diagnostics: [],
        })
      },
    )
  })

  describe('analysis status', () => {
    it('reports complete analysis for unresolved dynamic class expressions', () => {
      const result = analyzeTemplate(external('<div [class]="classes"></div>'))

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.classReferences).toMatchObject([{ kind: 'unresolved', expression: 'classes' }])
    })

    it('reports partial analysis for malformed markup without elements', () => {
      const result = analyzeTemplate(external('</div>'))

      expect(result.status).toBe('partial')
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])
      expect(result.diagnostics.length).toBeGreaterThan(0)
    })

    it('reports partial analysis for an empty template after a transformed parser failure', () => {
      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeTemplate(external(''))

      expect(result.status).toBe('partial')
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)
    })

    it('reports failed analysis for an empty template after an authored parser failure', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      const result = analyzeTemplate(external(''))

      expect(result.status).toBe('failed')
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toHaveLength(1)
    })
  })

  describe('combined template evidence', () => {
    it('preserves markup and class references together', () => {
      const result = analyzeTemplate(
        external(
          '<article class="card">' +
            '<span [class.active]="enabled"></span>' +
            '<div [ngClass]="\'surface\'"></div>' +
            '</article>',
        ),
      )

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toHaveLength(1)
      expect(result.elements[0]?.tagName).toBe('article')
      expect(result.elements[0]?.children.map((child) => child.tagName)).toEqual(['span', 'div'])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'possible', name: 'active' },
        { kind: 'possible', name: 'surface' },
      ])
    })

    it('preserves authored reference order across elements', () => {
      const result = analyzeTemplate(
        external(
          '<div class="first">' + '<span class="second"></span>' + '</div><p class="third"></p>',
        ),
      )

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'first' },
        { kind: 'static', name: 'second' },
        { kind: 'static', name: 'third' },
      ])

      expect(result.elements.map((element) => element.tagName)).toEqual(['div', 'p'])
    })

    it('does not duplicate structural directive host evidence', () => {
      const result = analyzeTemplate(
        external('<div *ngIf="visible" class="card" ' + '[class.active]="enabled"></div>'),
      )

      expect(result.elements).toHaveLength(1)
      expect(result.elements[0]?.tagName).toBe('div')

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'possible', name: 'active' },
      ])
    })

    it('preserves evidence across control-flow branches', () => {
      const result = analyzeTemplate(
        external(
          '@if (visible) { <div class="card"></div> } ' +
            '@else { <span class="placeholder"></span> }',
        ),
      )

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements.map((element) => element.tagName)).toEqual(['div', 'span'])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'static', name: 'placeholder' },
      ])
    })

    it('preserves unsupported bindings without duplicate references', () => {
      const result = analyzeTemplate(
        external('<div class="card" [(class.active)]="enabled" ' + '[class.hidden]="false"></div>'),
      )

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        {
          kind: 'unresolved',
          expression: '[(class.active)]="enabled"',
        },
      ])
    })

    it('respects non-bindable descendants', () => {
      const result = analyzeTemplate(
        external(
          '<section ngNonBindable>' +
            '<div class="card" [class.active]="enabled"></div>' +
            '</section>',
        ),
      )

      expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    })
  })

  describe('authored component references', () => {
    it('discovers potential component tags in authored source order', () => {
      const result = analyzeTemplate(
        external('<app-card><app-title /></app-card>' + '<app-card></app-card><app-footer />'),
      )

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.componentReferences.map(({ name }) => name)).toEqual([
        'app-card',
        'app-title',
        'app-card',
        'app-footer',
      ])
    })

    it('preserves original element and tag name locations', () => {
      const content = '<app-card title="Example"><span></span></app-card>'
      const source = external(content)
      const result = analyzeTemplate(source)

      expect(result.componentReferences).toEqual([
        {
          name: 'app-card',
          location: source.location(0, content.length),
          nameLocation: source.location(1, 9),
          evidence: {
            kind: 'source',
            reason: 'Authored Angular reference using a potential component tag',
            locations: [source.location(1, 9)],
          },
        },
      ])

      expect(result.componentReferences[0]).not.toHaveProperty('component')
    })

    it('preserves external template component ownership', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const owner = createSourceLocationResolver(document)(0, document.content.length)
      const source = external('<app-child />')
      const result = analyzeTemplate(source, owner)

      expect(result.componentReferences).toMatchObject([
        {
          name: 'app-child',
          location: source.location(0, source.document.content.length),
          nameLocation: source.location(1, 10),
          component: owner,
        },
      ])
    })

    it('ignores native HTML and Angular built-in elements', () => {
      const result = analyzeTemplate(
        external(
          '<div><article></article></div>' +
            '<ng-container><app-card /></ng-container>' +
            '<ng-template><app-title /></ng-template>' +
            '<ng-content></ng-content>',
        ),
      )

      expect(result.status).toBe('complete')
      expect(result.componentReferences.map(({ name }) => name)).toEqual(['app-card', 'app-title'])
    })

    it('ignores potential component tags in non-HTML namespaces', () => {
      const result = analyzeTemplate(
        external(
          '<svg><custom-shape></custom-shape></svg>' +
            '<math><custom-symbol></custom-symbol></math>' +
            '<app-card />',
        ),
      )

      expect(result.componentReferences.map(({ name }) => name)).toEqual(['app-card'])
    })

    it('does not infer component references from arbitrary attributes or classes', () => {
      const result = analyzeTemplate(
        external('<div appCard class="app-card"></div><button app-card></button>'),
      )

      expect(result.status).toBe('complete')
      expect(result.componentReferences).toEqual([])
    })

    it('ignores non-bindable descendants while preserving the host', () => {
      const result = analyzeTemplate(
        external(
          '<app-host ngNonBindable>' +
            '<app-child><app-nested></app-nested></app-child>' +
            '</app-host><app-sibling />',
        ),
      )

      expect(result.componentReferences.map(({ name }) => name)).toEqual([
        'app-host',
        'app-sibling',
      ])
    })

    it('does not duplicate structural directive host references', () => {
      const result = analyzeTemplate(external('<app-card *ngIf="visible"></app-card>'))

      expect(result.status).toBe('complete')
      expect(result.componentReferences.map(({ name }) => name)).toEqual(['app-card'])
    })

    it('preserves authored references across control-flow branches', () => {
      const result = analyzeTemplate(
        external('@if (visible) { <app-card /> } ' + '@else { <app-placeholder /> }'),
      )

      expect(result.status).toBe('complete')
      expect(result.componentReferences.map(({ name }) => name)).toEqual([
        'app-card',
        'app-placeholder',
      ])
    })

    it('rejects component names without matching source evidence', () => {
      const source = external('<app-card />')
      const result = analyzeTemplate({
        ...source,
        read() {
          return 'mismatch'
        },
      })

      expect(result.elements).toHaveLength(1)
      expect(result.componentReferences).toEqual([])
    })

    it('preserves recovered references alongside parser diagnostics', () => {
      const result = analyzeTemplate(external('<app-card></app-card><div></span></div>'))

      expect(result.status).toBe('partial')
      expect(result.diagnostics.length).toBeGreaterThan(0)
      expect(result.componentReferences.map(({ name }) => name)).toEqual(['app-card'])
    })

    it('preserves authored references after a transformed parser failure', () => {
      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeTemplate(external('<app-card />'))

      expect(result.status).toBe('partial')
      expect(result.componentReferences.map(({ name }) => name)).toEqual(['app-card'])
    })

    it('does not reconstruct references after an authored parser failure', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      const result = analyzeTemplate(external('<app-card />'))

      expect(result.status).toBe('failed')
      expect(result.componentReferences).toEqual([])
    })

    it('maps escaped inline component names to original TypeScript locations', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: [
          "import { Component } from '@angular/core'",
          String.raw`@Component({ template: '<app-c\u0061rd />' })`,
          'class CardComponent {}',
        ].join('\n'),
      }

      const parsed = parseAngularDocument(document)

      if (parsed.ast === undefined) {
        throw new Error('Expected parsed component document')
      }

      const angularSource = createAngularSource(document)
      const component = discoverComponents(parsed.ast, angularSource)[0]

      if (component === undefined) {
        throw new Error('Expected Angular component')
      }

      const analysis = analyzeComponent(component, angularSource)

      if (analysis.inlineTemplate === undefined) {
        throw new Error('Expected inline template')
      }

      const source = createInlineTemplateSource(document, analysis.inlineTemplate)
      const owner = analysis.declaration.location
      const result = analyzeTemplate(source, owner)
      const resolveLocation = createSourceLocationResolver(document)
      const rawName = String.raw`app-c\u0061rd`
      const rawElement = String.raw`<app-c\u0061rd />`
      const nameStart = document.content.indexOf(rawName)
      const elementStart = document.content.indexOf(rawElement)

      expect(result.status).toBe('complete')
      expect(result.componentReferences).toMatchObject([
        {
          name: 'app-card',
          location: resolveLocation(elementStart, elementStart + rawElement.length),
          nameLocation: resolveLocation(nameStart, nameStart + rawName.length),
          component: owner,
          evidence: {
            kind: 'source',
            locations: [resolveLocation(nameStart, nameStart + rawName.length)],
          },
        },
      ])
    })
  })

  describe('diagnostic propagation', () => {
    it('preserves valid evidence alongside malformed bindings', () => {
      const result = analyzeTemplate(
        external('<article class="card"></article>' + '<div [class]="("></div>'),
      )

      expect(result.elements).toHaveLength(2)
      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(2)

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'unresolved', expression: '(' },
      ])
    })

    it('preserves deduplicated parser diagnostics', () => {
      const result = analyzeTemplate(external('<div class="card"></span></div>'))

      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]?.code).toBe('angular-template-parse-error')

      expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    })

    it('preserves static class extraction diagnostics', () => {
      const source = external('<div class="card"></div>')

      const result = analyzeTemplate({
        ...source,
        read() {
          return 'mismatch'
        },
      })

      expect(result.elements).toHaveLength(1)
      expect(result.classReferences).toEqual([])
      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]?.code).toBe('angular-class-source-mismatch')
    })

    it('places parser diagnostics before extraction diagnostics', () => {
      const source = external('<div class="card"></span></div>')

      const result = analyzeTemplate({
        ...source,
        read() {
          return 'mismatch'
        },
      })

      expect(result.status).toBe('partial')
      expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
        'angular-template-parse-error',
        'angular-class-source-mismatch',
      ])
    })
  })

  describe('parser failure isolation', () => {
    it('preserves authored evidence after a transformed parser failure', () => {
      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeTemplate(
        external('<div class="card" [class.active]="enabled" ' + '[ngClass]="\'surface\'"></div>'),
      )

      expect(result.elements).toHaveLength(1)

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        {
          kind: 'unresolved',
          expression: '[class.active]="enabled"',
        },
        {
          kind: 'unresolved',
          expression: "'surface'",
        },
      ])

      expect(result.status).toBe('partial')
      expect(result.diagnostics).toEqual([
        {
          code: 'angular-template-parse-failed',
          severity: 'error',
          message: 'Angular transformed template parsing failed: Transformed parser failure',
          source: 'angular',
        },
      ])
    })

    it('does not reconstruct markup after an authored parser failure', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      const result = analyzeTemplate(external('<div class="card" [class.active]="true"></div>'))

      expect(result.status).toBe('failed')
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])

      expect(result.diagnostics).toEqual([
        {
          code: 'angular-template-parse-failed',
          severity: 'error',
          message: 'Angular authored template parsing failed: Authored parser failure',
          source: 'angular',
        },
      ])
    })

    it('preserves both parser failures', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeTemplate(external('<div class="card"></div>'))

      expect(result.status).toBe('failed')
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])

      expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
        'angular-template-parse-failed',
        'angular-template-parse-failed',
      ])
    })

    it('retains authored parser diagnostics after a transformed failure', () => {
      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeTemplate(external('<div class="card"></span></div>'))

      expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])

      expect(result.status).toBe('partial')
      expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
        'angular-template-parse-error',
        'angular-template-parse-failed',
      ])
    })
  })

  describe('source mapping and ownership', () => {
    it('preserves external template locations and component ownership', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)

      const source = external(
        '<article class="c&#97;rd">' + '<span [class.active]="enabled"></span>' + '</article>',
      )

      const result = analyzeTemplate(source, component)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements[0]?.component).toEqual(component)
      expect(result.elements[0]?.children[0]?.component).toEqual(component)

      const expected = [
        ['card', 'c&#97;rd'],
        ['active', 'active'],
      ] as const

      expect(result.classReferences).toHaveLength(expected.length)

      for (const [index, reference] of result.classReferences.entries()) {
        const entry = expected[index]

        if (entry === undefined) {
          throw new Error('Unexpected class reference')
        }

        const [name, raw] = entry
        const start = source.document.content.indexOf(raw)

        expect(reference).toMatchObject({
          name,
          component,
          location: source.location(start, start + raw.length),
        })
      }
    })

    it('maps inline template evidence to the original TypeScript document', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: [
          "import { Component } from '@angular/core'",
          String.raw`@Component({ template: '<div class="c\u0061rd" [class.\u0061ctive]="enabled"></div>' })`,
          'class CardComponent {}',
        ].join('\n'),
      }

      const parsed = parseAngularDocument(document)

      if (parsed.ast === undefined) {
        throw new Error('Expected parsed component document')
      }

      const angularSource = createAngularSource(document)
      const component = discoverComponents(parsed.ast, angularSource)[0]

      if (component === undefined) {
        throw new Error('Expected Angular component')
      }

      const analysis = analyzeComponent(component, angularSource)

      if (analysis.inlineTemplate === undefined) {
        throw new Error('Expected inline template')
      }

      const source = createInlineTemplateSource(document, analysis.inlineTemplate)

      const owner = analysis.declaration.location
      const result = analyzeTemplate(source, owner)
      const resolveLocation = createSourceLocationResolver(document)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toHaveLength(1)
      const element = result.elements[0]

      if (element?.origin !== 'authored') {
        throw new Error('Expected an authored markup element')
      }

      expect(element.component).toEqual(owner)
      expect(element.location.uri).toBe(document.uri)

      const expected = [
        ['static', 'card', String.raw`c\u0061rd`],
        ['possible', 'active', String.raw`\u0061ctive`],
      ] as const

      expect(result.classReferences).toHaveLength(expected.length)

      for (const [index, reference] of result.classReferences.entries()) {
        const entry = expected[index]

        if (entry === undefined) {
          throw new Error('Unexpected class reference')
        }

        const [kind, name, raw] = entry
        const start = document.content.indexOf(raw)

        expect(reference).toMatchObject({
          kind,
          name,
          component: owner,
          location: resolveLocation(start, start + raw.length),
        })
      }
    })
  })
})
