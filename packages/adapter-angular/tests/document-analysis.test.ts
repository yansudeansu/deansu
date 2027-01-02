import * as compiler from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeAngularDocument } from '../src/document-analysis.js'

function createDocument(content: string, languageId = 'typescript'): SourceDocument {
  return {
    uri: 'file:///components/card.component.ts',
    languageId,
    content,
  }
}

function analyze(content: string) {
  return analyzeAngularDocument(createDocument(content))
}

describe('analyzeAngularDocument', () => {
  describe('document identity and empty findings', () => {
    it.each([
      '',
      '   ',
      '// Comment',
      'const value = 42',
      'class CardComponent {}',
      "import { Component } from '@angular/core'",
      '@Component({}) class CardComponent {}',
    ])('returns complete empty findings for %j', (content) => {
      const document = createDocument(content)

      expect(analyzeAngularDocument(document)).toEqual({
        documentUri: document.uri,
        status: 'complete',
        classReferences: [],
        inlineStyles: [],
        moduleImports: [],
        componentDeclarations: [],
        componentReferences: [],
        styleBlocks: [],
        externalStyleReferences: [],
        externalTemplateReferences: [],
        elements: [],
        diagnostics: [],
      })
    })

    it('preserves component declarations without resource metadata', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({})
        class CardComponent {}
      `)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.componentDeclarations?.[0]?.name).toBe('CardComponent')
      expect(result.classReferences).toEqual([])
      expect(result.styleBlocks).toEqual([])
      expect(result.externalStyleReferences).toEqual([])
      expect(result.externalTemplateReferences).toEqual([])
      expect(result.elements).toEqual([])
    })

    it('preserves successful empty inline template analysis', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({ template: '' })
        class CardComponent {}
      `)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])
    })

    it('exposes component references alongside authored inline style findings', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({
          template: '<app-child style="color: red"></app-child>'
        })
        class CardComponent {}
      `)

      expect(result.status).toBe('complete')
      expect(result.elements).toHaveLength(1)
      expect(result.componentReferences).toMatchObject([
        {
          name: 'app-child',
          component: result.componentDeclarations?.[0]?.location,
          location: { uri: result.documentUri },
          nameLocation: { uri: result.documentUri },
          evidence: { kind: 'source' },
        },
      ])
      expect(result.inlineStyles).toHaveLength(1)
      expect(result.inlineStyles).toMatchObject([
        {
          content: {
            languageId: 'css',
            mappedContent: {
              value: 'color: red',
            },
          },
          entries: [
            {
              kind: 'unresolved',
              expression: 'color: red',
            },
          ],
        },
      ])
      expect(result.inlineStyles?.[0]?.component).toBeDefined()
    })
  })

  describe('module-level stylesheet imports', () => {
    it('preserves literal and computed dynamic dependency evidence', () => {
      const content = `
const theme = import('./theme.css')
const feature = import('./feature.ts')
const computed = import(themePath)
const ordinary = loader.import('./ignored.css')
const required = require('./ignored.css')
`
      const result = analyze(content)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.externalStyleReferences).toMatchObject([
        {
          specifier: './theme.css',
          dependencyKind: 'dynamic',
          resolutionMode: 'module',
          languageId: 'css',
          scopes: [{ kind: 'global' }],
        },
      ])

      expect(result.moduleImports).toMatchObject([
        { specifier: './feature.ts', dependencyKind: 'dynamic' },
      ])

      expect(result.unresolvedDynamicImports).toHaveLength(1)

      const [reference] = result.unresolvedDynamicImports ?? []

      if (!reference) {
        throw new Error('Expected unresolved dynamic import evidence')
      }

      expect(reference.location.uri).toBe(result.documentUri)
      expect(reference.argumentLocation.uri).toBe(result.documentUri)

      expect(
        content.slice(reference.location.range.start.offset, reference.location.range.end.offset),
      ).toBe('import(themePath)')

      expect(
        content.slice(
          reference.argumentLocation.range.start.offset,
          reference.argumentLocation.range.end.offset,
        ),
      ).toBe('themePath')

      expect(reference).not.toHaveProperty('specifier')
    })

    it('discovers package stylesheet imports without Angular components', () => {
      const content = "import '@deansu/ui/styles.css'"
      const result = analyze(content)
      const reference = result.externalStyleReferences?.[0]

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.componentDeclarations).toEqual([])
      expect(result.externalStyleReferences).toHaveLength(1)

      expect(reference).toMatchObject({
        resolutionMode: 'module',
        specifier: '@deansu/ui/styles.css',
        languageId: 'css',
        scopes: [{ kind: 'global' }],
      })

      if (!reference?.specifierLocation) {
        throw new Error('Expected stylesheet import locations')
      }

      expect(reference.component).toBeUndefined()
      expect(
        content.slice(reference.location.range.start.offset, reference.location.range.end.offset),
      ).toBe(content)

      expect(
        content.slice(
          reference.specifierLocation.range.start.offset,
          reference.specifierLocation.range.end.offset,
        ),
      ).toBe('@deansu/ui/styles.css')
    })

    it('preserves CSS module scope uncertainty', () => {
      const result = analyze("import styles from './theme.module.css'")

      expect(result.externalStyleReferences).toMatchObject([
        {
          resolutionMode: 'module',
          specifier: './theme.module.css',
          languageId: 'css',
          scopes: [{ kind: 'unknown' }],
        },
      ])
    })

    it('ignores type-only and non-stylesheet imports', () => {
      const result = analyze(`
        import type { Theme } from './theme.css'
        import { helper } from './helper'
        import './bootstrap'
      `)

      expect(result.status).toBe('complete')
      expect(result.externalStyleReferences).toEqual([])
    })

    it('keeps module imports separate from component-owned styles', () => {
      const result = analyze(`
        import { Component } from '@angular/core'
        import '@example/styles/theme.css'

        @Component({
          template: '<article></article>',
          styleUrl: './card.css'
        })
        class CardComponent {}
      `)

      const component = result.componentDeclarations?.[0]

      if (!component) {
        throw new Error('Expected component declaration')
      }

      expect(result.status).toBe('complete')
      expect(result.externalStyleReferences).toMatchObject([
        {
          specifier: '@example/styles/theme.css',
          scopes: [{ kind: 'global' }],
        },
        {
          specifier: './card.css',
          component: component.location,
          scopes: [{ kind: 'component', owner: component.location }],
        },
      ])

      expect(result.externalStyleReferences?.[0]?.component).toBeUndefined()
    })
  })

  describe('combined findings and source locations', () => {
    function read(document: SourceDocument, location: SourceLocation): string {
      expect(location.uri).toBe(document.uri)

      return document.content.slice(location.range.start.offset, location.range.end.offset)
    }

    it('combines inline template findings and stylesheet resources', () => {
      const document = createDocument(`
        import { Component } from '@angular/core'

        @Component({
          template: '<article class="card"><span [class.active]="enabled"></span></article>',
          styles: ['.card {}', '.active {}'],
          styleUrls: ['./shared.css', './theme.scss']
        })
        class CardComponent {}
      `)

      const result = analyzeAngularDocument(document)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.elements).toHaveLength(1)
      expect(result.externalTemplateReferences).toEqual([])

      const component = result.componentDeclarations?.[0]
      const element = result.elements?.[0]

      if (!component || element?.origin !== 'authored') {
        throw new Error('Expected component and authored markup findings')
      }

      expect(component.name).toBe('CardComponent')
      expect(element.tagName).toBe('article')
      expect(element.component).toEqual(component.location)
      expect(element.children[0]?.component).toEqual(component.location)

      expect(read(document, element.location)).toBe(
        '<article class="card"><span [class.active]="enabled"></span></article>',
      )

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card', component: component.location },
        { kind: 'possible', name: 'active', component: component.location },
      ])

      expect(result.classReferences.map(({ location }) => read(document, location))).toEqual([
        'card',
        'active',
      ])

      expect(result.styleBlocks.map(({ location }) => read(document, location))).toEqual([
        '.card {}',
        '.active {}',
      ])

      expect(result.externalStyleReferences).toMatchObject([
        { specifier: './shared.css', languageId: 'css' },
        { specifier: './theme.scss', languageId: 'scss' },
      ])

      for (const resource of [...result.styleBlocks, ...(result.externalStyleReferences ?? [])]) {
        expect(resource.component).toEqual(component.location)
        expect(resource.scopes).toEqual([{ kind: 'component', owner: component.location }])
      }
    })

    it('discovers external template resources without analyzing their contents', () => {
      const document = createDocument(`
        import { Component } from '@angular/core'

        @Component({
          templateUrl: './card.html',
          styles: '.card {}',
          styleUrl: './shared.css'
        })
        class CardComponent {}
      `)

      const result = analyzeAngularDocument(document)
      const component = result.componentDeclarations?.[0]
      const template = result.externalTemplateReferences?.[0]

      if (!component || !template) {
        throw new Error('Expected component and external template findings')
      }

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])
      expect(result.externalTemplateReferences).toHaveLength(1)
      expect(result.styleBlocks).toHaveLength(1)
      expect(result.externalStyleReferences).toHaveLength(1)

      expect(template).toMatchObject({
        specifier: './card.html',
        languageId: 'html',
        component: component.location,
      })

      expect(read(document, template.specifierLocation)).toBe('./card.html')
    })

    it('preserves decoded template and stylesheet source mappings', () => {
      const document = createDocument(String.raw`
        import { Component } from '@angular/core'

        @Component({
          template: '<div class="c\u0061rd" [class.\u0061ctive]="enabled"></div>',
          styles: '.card {\ncolor: red;\n}',
          styleUrl: './shared\x2ecss'
        })
        class CardComponent {}
      `)

      const result = analyzeAngularDocument(document)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'possible', name: 'active' },
      ])

      expect(result.classReferences.map(({ location }) => read(document, location))).toEqual([
        String.raw`c\u0061rd`,
        String.raw`\u0061ctive`,
      ])

      const style = result.styleBlocks[0]
      const reference = result.externalStyleReferences?.[0]

      if (!style || !reference) {
        throw new Error('Expected stylesheet findings')
      }

      expect(style.mappedContent?.value).toBe('.card {\ncolor: red;\n}')
      expect(read(document, style.location)).toBe(String.raw`.card {\ncolor: red;\n}`)

      expect(reference.specifier).toBe('./shared.css')
      expect(read(document, reference.specifierLocation)).toBe(String.raw`./shared\x2ecss`)
    })

    it('preserves unresolved class expressions without marking analysis partial', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({
          template: '<div class="card" [class]="classes"></div>'
        })
        class CardComponent {}
      `)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'unresolved', expression: 'classes' },
      ])
    })
  })

  describe('multiple components and ownership', () => {
    it('preserves independent component findings in declaration order', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({
          template: '<article class="first"><span class="shared"></span></article>',
          styles: '.first {}',
          styleUrl: './shared.css'
        })
        class FirstComponent {}

        @Component({
          templateUrl: './second.html',
          styles: '.second {}',
          styleUrl: './shared.css'
        })
        class SecondComponent {}

        @Component({
          template: '<section class="third"><div class="shared"></div></section>',
          styles: '.third {}',
          styleUrl: './shared.css'
        })
        class ThirdComponent {}
      `)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.componentDeclarations?.map(({ name }) => name)).toEqual([
        'FirstComponent',
        'SecondComponent',
        'ThirdComponent',
      ])

      const [first, second, third] = result.componentDeclarations ?? []

      if (!first || !second || !third) {
        throw new Error('Expected three component declarations')
      }

      expect(result.elements).toMatchObject([
        {
          tagName: 'article',
          component: first.location,
          children: [{ tagName: 'span', component: first.location }],
        },
        {
          tagName: 'section',
          component: third.location,
          children: [{ tagName: 'div', component: third.location }],
        },
      ])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'first', component: first.location },
        { kind: 'static', name: 'shared', component: first.location },
        { kind: 'static', name: 'third', component: third.location },
        { kind: 'static', name: 'shared', component: third.location },
      ])

      expect(result.styleBlocks.map(({ component }) => component)).toEqual([
        first.location,
        second.location,
        third.location,
      ])

      expect(result.externalStyleReferences).toMatchObject([
        { specifier: './shared.css', component: first.location },
        { specifier: './shared.css', component: second.location },
        { specifier: './shared.css', component: third.location },
      ])

      expect(result.externalTemplateReferences).toMatchObject([
        { specifier: './second.html', component: second.location },
      ])
    })

    it('preserves duplicate external template references with distinct owners', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({ templateUrl: './shared.html' })
        class FirstComponent {}

        @Component({ templateUrl: './shared.html' })
        class SecondComponent {}
      `)

      const [first, second] = result.componentDeclarations ?? []

      if (!first || !second) {
        throw new Error('Expected two component declarations')
      }

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toEqual([])
      expect(result.classReferences).toEqual([])

      expect(result.externalTemplateReferences).toMatchObject([
        { specifier: './shared.html', component: first.location },
        { specifier: './shared.html', component: second.location },
      ])

      expect(first.location).not.toEqual(second.location)

      expect(result.externalTemplateReferences?.[0]?.specifierLocation).not.toEqual(
        result.externalTemplateReferences?.[1]?.specifierLocation,
      )
    })

    it('preserves anonymous component ownership alongside named components', () => {
      const result = analyze(`
        import { Component as NgComponent } from '@angular/core'

        @NgComponent({ template: '<div class="named"></div>' })
        class NamedComponent {}

        @NgComponent({
          template: '<section class="anonymous"></section>',
          styles: '.anonymous {}',
          styleUrl: './anonymous.css'
        })
        export default class {}
      `)

      const [named, anonymous] = result.componentDeclarations ?? []

      if (!named || !anonymous) {
        throw new Error('Expected named and anonymous component declarations')
      }

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(named.name).toBe('NamedComponent')
      expect(anonymous.name).toBeUndefined()
      expect(named.location).not.toEqual(anonymous.location)

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'named', component: named.location },
        { kind: 'static', name: 'anonymous', component: anonymous.location },
      ])

      expect(result.elements).toMatchObject([
        { tagName: 'div', component: named.location },
        { tagName: 'section', component: anonymous.location },
      ])

      expect(result.styleBlocks[0]?.component).toEqual(anonymous.location)
      expect(result.externalStyleReferences?.[0]?.component).toEqual(anonymous.location)
    })

    it('preserves available findings alongside unresolved component metadata', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({ template: '<div class="first"></div>' })
        class FirstComponent {}

        @Component(dynamicMetadata)
        class SecondComponent {}

        @Component({
          template: '<section class="third"></section>',
          styles: '.third {}'
        })
        class ThirdComponent {}
      `)

      const [first, second, third] = result.componentDeclarations ?? []

      if (!first || !second || !third) {
        throw new Error('Expected three component declarations')
      }

      expect(result.status).toBe('partial')

      expect(result.componentDeclarations?.map(({ name }) => name)).toEqual([
        'FirstComponent',
        'SecondComponent',
        'ThirdComponent',
      ])

      expect(result.diagnostics.map(({ code }) => code)).toEqual([
        'angular-unsupported-component-metadata',
      ])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'first', component: first.location },
        { kind: 'static', name: 'third', component: third.location },
      ])

      expect(result.elements).toMatchObject([
        { tagName: 'div', component: first.location },
        { tagName: 'section', component: third.location },
      ])

      expect(result.styleBlocks).toHaveLength(1)
      expect(result.styleBlocks[0]?.component).toEqual(third.location)
    })
  })

  describe('diagnostics and parser failure isolation', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('preserves metadata and recovered template findings', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({
          template: '<div class="card"></span></div>',
          styles: '.card {}',
          styleUrl: './shared.css'
        })
        class CardComponent {}
      `)

      expect(result.status).toBe('partial')
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.styleBlocks).toHaveLength(1)
      expect(result.externalStyleReferences).toHaveLength(1)
      expect(result.elements).toHaveLength(1)

      expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])

      expect(result.diagnostics.map(({ code }) => code)).toEqual(['angular-template-parse-error'])
    })

    it('preserves deterministic diagnostic ordering across analysis stages', () => {
      const document = createDocument(`
        import { Component } from '@angular/core'

        const duplicate = 1
        const duplicate = 2

        @Component({
          template: '<div class="first"></span></div>',
          styles: dynamicStyles
        })
        class FirstComponent {}

        @Component(dynamicMetadata)
        class SecondComponent {}

        @Component({ template: '<div class="third"></div>' })
        class ThirdComponent {}
      `)

      const result = analyzeAngularDocument(document)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('partial')
      expect(result.componentDeclarations).toHaveLength(3)

      expect(result.diagnostics.map(({ code }) => code)).toEqual([
        'angular-parse-error',
        'angular-unsupported-inline-style',
        'angular-template-parse-error',
        'angular-unsupported-component-metadata',
      ])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'first' },
        { kind: 'static', name: 'third' },
      ])

      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.location?.uri).toBe(document.uri)
      }
    })

    it('omits unavailable markup while preserving component metadata', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({
          template: '<div class="card"></div>',
          styles: '.card {}',
          styleUrl: './shared.css'
        })
        class CardComponent {}
      `)

      expect(result.status).toBe('partial')
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.styleBlocks).toHaveLength(1)
      expect(result.externalStyleReferences).toHaveLength(1)
      expect(result.classReferences).toEqual([])
      expect(result).not.toHaveProperty('elements')

      expect(result.diagnostics).toEqual([
        {
          code: 'angular-template-parse-failed',
          severity: 'error',
          message: 'Angular authored template parsing failed: Authored parser failure',
          source: 'angular',
        },
      ])
    })

    it('continues analyzing components after an authored parser failure', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({
          template: '<div class="first"></div>',
          styles: '.first {}'
        })
        class FirstComponent {}

        @Component({
          template: '<section class="second"></section>',
          styles: '.second {}'
        })
        class SecondComponent {}
      `)

      const [first, second] = result.componentDeclarations ?? []

      if (!first || !second) {
        throw new Error('Expected two component declarations')
      }

      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(1)

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'second', component: second.location },
      ])

      expect(result.elements).toMatchObject([{ tagName: 'section', component: second.location }])

      expect(result.styleBlocks.map(({ component }) => component)).toEqual([
        first.location,
        second.location,
      ])
    })

    it('preserves available empty markup alongside unavailable templates', () => {
      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({ template: '<div class="first"></div>' })
        class FirstComponent {}

        @Component({ template: '' })
        class SecondComponent {}
      `)

      expect(result.status).toBe('partial')
      expect(result.componentDeclarations).toHaveLength(2)
      expect(result.diagnostics).toHaveLength(1)
      expect(result.classReferences).toEqual([])
      expect(result.elements).toEqual([])
    })

    it('preserves empty recovered markup after malformed template parsing', () => {
      const result = analyze(`
        import { Component } from '@angular/core'

        @Component({ template: '</div>' })
        class CardComponent {}
      `)

      expect(result.status).toBe('partial')
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.diagnostics.length).toBeGreaterThan(0)
      expect(result.classReferences).toEqual([])
      expect(result.elements).toEqual([])
    })
  })

  describe('document analysis status', () => {
    it('preserves document identity after recoverable parser errors', () => {
      const document = createDocument(`
        const duplicate = 1
        const duplicate = 2
      `)

      const result = analyzeAngularDocument(document)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]?.code).toBe('angular-parse-error')
      expect(result.componentDeclarations).toEqual([])
      expect(result.elements).toEqual([])
    })

    it('preserves document identity after fatal parser errors', () => {
      const document = createDocument('const value =')
      const result = analyzeAngularDocument(document)

      expect(result).toEqual({
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        styleBlocks: [],
        diagnostics: [
          expect.objectContaining({
            code: 'angular-parse-failed',
            severity: 'error',
            source: 'angular',
          }),
        ],
      })
    })

    it.each(['html', 'css', 'javascript', 'tsx', 'vue', 'svelte'])(
      'rejects unsupported language %s',
      (languageId) => {
        const document = createDocument('', languageId)

        expect(analyzeAngularDocument(document)).toEqual({
          documentUri: document.uri,
          status: 'failed',
          classReferences: [],
          styleBlocks: [],
          diagnostics: [
            {
              code: 'angular-unsupported-language',
              severity: 'error',
              message: `Unsupported language: ${languageId}`,
              source: 'angular',
            },
          ],
        })
      },
    )
  })
})
