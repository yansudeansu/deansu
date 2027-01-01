import type {
  ExternalTemplateAnalyzer,
  ExternalTemplateReference,
  SourceDocument,
} from '@deansu/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as documentAnalysis from '../src/document-analysis.js'
import * as externalTemplateAnalysis from '../src/external-template-analysis.js'
import * as publicApi from '../src/index.js'
import { angularAdapter, createAngularAdapter } from '../src/index.js'

describe('Angular adapter public API', () => {
  describe('public exports', () => {
    it('exposes the adapter factory, default instance, boundary helper, and script interpreter factory', () => {
      expect(Object.keys(publicApi).sort()).toEqual([
        'analyzeAngularStyleBoundaries',
        'angularAdapter',
        'createAngularAdapter',
        'createAngularScriptInterpreter',
      ])
    })

    it('exposes an adapter factory', () => {
      expect(typeof createAngularAdapter).toBe('function')
    })

    it('exposes a ready-to-use adapter instance', () => {
      expect(typeof angularAdapter.analyze).toBe('function')
      expect(typeof angularAdapter.externalTemplates?.analyze).toBe('function')
    })
  })

  describe('adapter metadata', () => {
    it('identifies itself as an Angular framework adapter', () => {
      expect(angularAdapter.id).toBe('angular')
      expect(angularAdapter.kind).toBe('framework')
    })

    it('supports TypeScript component documents', () => {
      expect(angularAdapter.supportedLanguageIds).toEqual(['typescript'])
    })

    it('supports contextual HTML template analysis', () => {
      expect(angularAdapter.externalTemplates?.supportedLanguageIds).toEqual(['html'])
    })

    it('does not claim standalone HTML documents', () => {
      expect(angularAdapter.supportedLanguageIds).not.toContain('html')
    })
  })

  describe('component document analysis', () => {
    it('returns complete analysis for a TypeScript document without components', async () => {
      const document: SourceDocument = {
        uri: 'file:///utility.ts',
        languageId: 'typescript',
        content: 'export const value = 42',
      }

      expect(await angularAdapter.analyze(document)).toEqual({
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

    it('preserves component document findings through the public adapter', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({
            template: '<article class="card" [class.active]="enabled"></article>',
            styles: ['.card { color: red }'],
            styleUrl: './card.css',
          })
          class CardComponent {}
        `,
      }

      const result = await angularAdapter.analyze(document)

      expect(result).toEqual(documentAnalysis.analyzeAngularDocument(document))
      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.componentDeclarations).toHaveLength(1)
      expect(result.elements).toHaveLength(1)
      expect(result.styleBlocks).toHaveLength(1)
      expect(result.externalStyleReferences).toHaveLength(1)

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'possible', name: 'active' },
      ])
    })

    it('preserves authored component references and independent inline owners', async () => {
      const document: SourceDocument = {
        uri: 'file:///components.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({ template: '<app-child />' })
          class FirstComponent {}

          @Component({ template: '<app-child /><app-footer />' })
          class SecondComponent {}
        `,
      }

      const result = await angularAdapter.analyze(document)
      const references = result.componentReferences ?? []
      const declarations = result.componentDeclarations ?? []

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(declarations).toHaveLength(2)
      expect(references.map(({ name }) => name)).toEqual(['app-child', 'app-child', 'app-footer'])

      expect(references.map(({ component }) => component)).toEqual([
        declarations[0]?.location,
        declarations[1]?.location,
        declarations[1]?.location,
      ])

      expect(
        references.map(({ nameLocation }) => {
          expect(nameLocation.uri).toBe(document.uri)

          return document.content.slice(
            nameLocation.range.start.offset,
            nameLocation.range.end.offset,
          )
        }),
      ).toEqual(['app-child', 'app-child', 'app-footer'])

      expect(
        references.map(({ location }) =>
          document.content.slice(location.range.start.offset, location.range.end.offset),
        ),
      ).toEqual(['<app-child />', '<app-child />', '<app-footer />'])

      expect(references.map(({ evidence }) => evidence.kind)).toEqual([
        'source',
        'source',
        'source',
      ])
    })

    it('preserves recovered inline component references', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({
            template: '<app-child /><div></span></div>',
          })
          class CardComponent {}
        `,
      }

      const result = await angularAdapter.analyze(document)

      expect(result.status).toBe('partial')
      expect(result.diagnostics.length).toBeGreaterThan(0)
      expect(result.componentReferences).toMatchObject([
        {
          name: 'app-child',
          component: result.componentDeclarations?.[0]?.location,
          nameLocation: { uri: document.uri },
          evidence: { kind: 'source' },
        },
      ])
    })

    it('preserves external template references through the public adapter', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({ templateUrl: './card.html' })
          class CardComponent {}
        `,
      }

      const result = await angularAdapter.analyze(document)

      expect(result).toEqual(documentAnalysis.analyzeAngularDocument(document))
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toEqual([])

      expect(result.externalTemplateReferences).toMatchObject([
        {
          specifier: './card.html',
          languageId: 'html',
          component: { uri: document.uri },
        },
      ])
    })

    it('preserves partial analysis and recovered findings', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({
            template: '<div class="card"></span></div>',
            styles: ['.card {}'],
          })
          class CardComponent {}
        `,
      }

      const result = await angularAdapter.analyze(document)

      expect(result).toEqual(documentAnalysis.analyzeAngularDocument(document))
      expect(result.status).toBe('partial')
      expect(result.elements).toHaveLength(1)
      expect(result.styleBlocks).toHaveLength(1)

      expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])

      expect(result.diagnostics).toMatchObject([
        {
          code: 'angular-template-parse-error',
          source: 'angular',
          location: { uri: document.uri },
        },
      ])
    })

    it('preserves failed TypeScript parsing results', async () => {
      const document: SourceDocument = {
        uri: 'file:///invalid.component.ts',
        languageId: 'typescript',
        content: 'const value =',
      }

      const result = await angularAdapter.analyze(document)

      expect(result).toEqual(documentAnalysis.analyzeAngularDocument(document))
      expect(result.status).toBe('failed')
      expect(result.classReferences).toEqual([])
      expect(result.styleBlocks).toEqual([])
      expect(result).not.toHaveProperty('elements')
      expect(result).not.toHaveProperty('componentDeclarations')
      expect(result).not.toHaveProperty('componentReferences')

      expect(result.diagnostics).toMatchObject([
        { code: 'angular-parse-failed', source: 'angular' },
      ])
    })

    it('rejects standalone HTML through component document analysis', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<div class="card"></div>',
      }

      expect(await angularAdapter.analyze(document)).toEqual({
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        styleBlocks: [],
        diagnostics: [
          {
            code: 'angular-unsupported-language',
            severity: 'error',
            message: 'Unsupported language: html',
            source: 'angular',
          },
        ],
      })
    })

    it('produces equivalent results from the factory and default instance', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({ template: '<div class="card"></div>' })
          class CardComponent {}
        `,
      }

      expect(await createAngularAdapter().analyze(document)).toEqual(
        await angularAdapter.analyze(document),
      )
    })
  })

  describe('contextual external template analysis', () => {
    async function createReference(): Promise<ExternalTemplateReference> {
      const result = await angularAdapter.analyze({
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({ templateUrl: './card.html' })
          class CardComponent {}
        `,
      })

      const reference = result.externalTemplateReferences?.[0]

      if (!reference) {
        throw new Error('Expected an external template reference')
      }

      return reference
    }

    function getAnalyzer(adapter = angularAdapter): ExternalTemplateAnalyzer {
      if (!adapter.externalTemplates) {
        throw new Error('Expected a contextual external template analyzer')
      }

      return adapter.externalTemplates
    }

    it('preserves contextual findings and component ownership', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<div class="card" [class.active]="enabled"></div>',
      }

      const reference = await createReference()
      const result = await getAnalyzer().analyze(document, reference)

      expect(result).toEqual(
        externalTemplateAnalysis.analyzeAngularExternalTemplate(document, reference),
      )
      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
          location: { uri: document.uri },
        },
        {
          kind: 'possible',
          name: 'active',
          component: reference.component,
          location: { uri: document.uri },
        },
      ])

      expect(result.elements).toMatchObject([
        {
          tagName: 'div',
          component: reference.component,
          location: { uri: document.uri },
        },
      ])

      expect(reference.component.uri).toBe('file:///card.component.ts')
    })

    it('preserves external component references and original source locations', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<app-child><app-title /></app-child>',
      }

      const reference = await createReference()
      const result = await getAnalyzer().analyze(document, reference)
      const references = result.componentReferences ?? []

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(references.map(({ name }) => name)).toEqual(['app-child', 'app-title'])

      for (const finding of references) {
        expect(finding.component).toEqual(reference.component)
        expect(finding.component?.uri).not.toBe(document.uri)
        expect(finding.location.uri).toBe(document.uri)
        expect(finding.nameLocation.uri).toBe(document.uri)

        expect(
          document.content.slice(
            finding.nameLocation.range.start.offset,
            finding.nameLocation.range.end.offset,
          ),
        ).toBe(finding.name)

        expect(finding.evidence).toMatchObject({
          kind: 'source',
          locations: [finding.nameLocation],
        })
      }

      expect(
        references.map(({ location }) =>
          document.content.slice(location.range.start.offset, location.range.end.offset),
        ),
      ).toEqual(['<app-child><app-title /></app-child>', '<app-title />'])
    })

    it('preserves recovered external component references', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<app-child /><div></span></div>',
      }

      const reference = await createReference()
      const result = await getAnalyzer().analyze(document, reference)

      expect(result.status).toBe('partial')
      expect(result.diagnostics.length).toBeGreaterThan(0)
      expect(result.componentReferences).toMatchObject([
        {
          name: 'app-child',
          component: reference.component,
          location: { uri: document.uri },
          nameLocation: { uri: document.uri },
          evidence: { kind: 'source' },
        },
      ])
    })

    it('preserves complete empty template analysis', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '',
      }

      const reference = await createReference()

      expect(await getAnalyzer().analyze(document, reference)).toEqual({
        documentUri: document.uri,
        status: 'complete',
        classReferences: [],
        inlineStyles: [],
        componentReferences: [],
        elements: [],
        diagnostics: [],
      })
    })

    it('preserves partial contextual analysis and recovered findings', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<div class="card"></span></div>',
      }

      const reference = await createReference()
      const result = await getAnalyzer().analyze(document, reference)

      expect(result).toEqual(
        externalTemplateAnalysis.analyzeAngularExternalTemplate(document, reference),
      )
      expect(result.status).toBe('partial')
      expect(result.elements).toHaveLength(1)

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
        },
      ])

      expect(result.diagnostics).toMatchObject([
        {
          code: 'angular-template-parse-error',
          source: 'angular',
          location: { uri: document.uri },
        },
      ])
    })

    it('preserves failed contextual analysis for unsupported languages', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.css',
        languageId: 'css',
        content: '.card {}',
      }

      const reference = await createReference()

      expect(await getAnalyzer().analyze(document, reference)).toEqual({
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        diagnostics: [
          {
            code: 'angular-template-language-unsupported',
            severity: 'error',
            message: 'Unsupported template language: css',
            source: 'angular',
            location: reference.location,
          },
        ],
      })
    })

    it('produces equivalent contextual results from the factory and default instance', async () => {
      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<div class="card"></div>',
      }

      const reference = await createReference()

      expect(await getAnalyzer(createAngularAdapter()).analyze(document, reference)).toEqual(
        await getAnalyzer().analyze(document, reference),
      )
    })
  })

  describe('unexpected exception handling', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it.each([
      new Error('Unexpected document analysis failure'),
      'Unexpected document analysis failure',
    ])('normalizes document analysis exceptions: %s', async (error) => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'export const value = 42',
      }

      const analyze = vi
        .spyOn(documentAnalysis, 'analyzeAngularDocument')
        .mockImplementationOnce(() => {
          throw error
        })

      expect(await angularAdapter.analyze(document)).toEqual({
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        styleBlocks: [],
        diagnostics: [
          {
            code: 'angular-analysis-failed',
            severity: 'error',
            message: 'Unexpected document analysis failure',
            source: 'angular',
          },
        ],
      })

      expect(analyze).toHaveBeenCalledExactlyOnceWith(document)
    })

    it.each([
      new Error('Unexpected external template analysis failure'),
      'Unexpected external template analysis failure',
    ])('normalizes external template analysis exceptions: %s', async (error) => {
      const componentDocument: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({ templateUrl: './card.html' })
          class CardComponent {}
        `,
      }

      const componentResult = await angularAdapter.analyze(componentDocument)
      const reference = componentResult.externalTemplateReferences?.[0]
      const analyzer = angularAdapter.externalTemplates

      if (!reference || !analyzer) {
        throw new Error('Expected contextual external template analysis')
      }

      const document: SourceDocument = {
        uri: 'file:///card.html',
        languageId: 'html',
        content: '<div class="card"></div>',
      }

      const analyze = vi
        .spyOn(externalTemplateAnalysis, 'analyzeAngularExternalTemplate')
        .mockImplementationOnce(() => {
          throw error
        })

      expect(await analyzer.analyze(document, reference)).toEqual({
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        diagnostics: [
          {
            code: 'angular-analysis-failed',
            severity: 'error',
            message: 'Unexpected external template analysis failure',
            source: 'angular',
          },
        ],
      })

      expect(analyze).toHaveBeenCalledExactlyOnceWith(document, reference)
    })
  })

  describe('factory behavior', () => {
    it('creates independent adapter instances', () => {
      const first = createAngularAdapter()
      const second = createAngularAdapter()

      expect(first).not.toBe(second)
      expect(first).not.toBe(angularAdapter)
      expect(first.externalTemplates).not.toBe(second.externalTemplates)
    })

    it('creates adapters with consistent metadata', () => {
      const adapter = createAngularAdapter()

      expect(adapter.id).toBe(angularAdapter.id)
      expect(adapter.kind).toBe(angularAdapter.kind)
      expect(adapter.supportedLanguageIds).toEqual(angularAdapter.supportedLanguageIds)
      expect(adapter.externalTemplates?.supportedLanguageIds).toEqual(
        angularAdapter.externalTemplates?.supportedLanguageIds,
      )
    })

    it('creates adapters with both analysis capabilities', () => {
      const adapter = createAngularAdapter()

      expect(typeof adapter.analyze).toBe('function')
      expect(typeof adapter.externalTemplates?.analyze).toBe('function')
    })
  })
})
