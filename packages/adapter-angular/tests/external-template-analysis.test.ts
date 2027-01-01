import * as compiler from '@angular/compiler'
import type { ExternalTemplateReference, SourceDocument, SourceLocation } from '@deansu/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeAngularDocument } from '../src/document-analysis.js'
import { analyzeAngularExternalTemplate } from '../src/external-template-analysis.js'

vi.mock('@angular/compiler', async (importOriginal) => {
  const actual = await importOriginal<typeof compiler>()

  return {
    ...actual,
    parseTemplate: vi.fn(actual.parseTemplate),
  }
})

function createDocument(content: string, languageId = 'html'): SourceDocument {
  return {
    uri: 'file:///components/card.html',
    languageId,
    content,
  }
}

function createReference(componentName = 'CardComponent'): ExternalTemplateReference {
  const result = analyzeAngularDocument({
    uri: `file:///components/${componentName}.ts`,
    languageId: 'typescript',
    content: `
      import { Component } from '@angular/core'

      @Component({ templateUrl: './card.html' })
      class ${componentName} {}
    `,
  })

  const reference = result.externalTemplateReferences?.[0]

  if (!reference) {
    throw new Error('Expected an external template reference')
  }

  return reference
}

function read(document: SourceDocument, location: SourceLocation): string {
  expect(location.uri).toBe(document.uri)

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

describe('analyzeAngularExternalTemplate', () => {
  describe('diagnostics and parser failures', () => {
    afterEach(() => {
      vi.mocked(compiler.parseTemplate).mockReset()
      vi.restoreAllMocks()
    })

    it('preserves recovered markup and external diagnostic locations', () => {
      const document = createDocument('<div class="card"></span></div>')
      const reference = createReference()
      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('partial')
      expect(result.elements).toHaveLength(1)

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
        },
      ])

      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]).toMatchObject({
        code: 'angular-template-parse-error',
        severity: 'error',
        source: 'angular',
        location: { uri: document.uri },
      })
    })

    it('preserves empty recovered markup after malformed template parsing', () => {
      const document = createDocument('</div>')
      const reference = createReference()
      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('partial')
      expect(result.classReferences).toEqual([])
      expect(result.elements).toEqual([])
      expect(result.diagnostics.length).toBeGreaterThan(0)
    })

    it('preserves authored findings when transformed parsing fails', () => {
      const document = createDocument('<div class="card" [class.active]="enabled"></div>')
      const reference = createReference()

      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('partial')

      expect(result.elements).toMatchObject([{ tagName: 'div', component: reference.component }])

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
        },
        {
          kind: 'unresolved',
          expression: '[class.active]="enabled"',
          component: reference.component,
        },
      ])

      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]).toMatchObject({
        code: 'angular-template-parse-failed',
        severity: 'error',
        source: 'angular',
      })
    })

    it('omits unavailable markup when authored parsing fails', () => {
      const document = createDocument('<div class="card"></div>')
      const reference = createReference()

      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      expect(analyzeAngularExternalTemplate(document, reference)).toEqual({
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        diagnostics: [
          {
            code: 'angular-template-parse-failed',
            severity: 'error',
            message: 'Angular authored template parsing failed: Authored parser failure',
            source: 'angular',
          },
        ],
      })
    })

    it('preserves diagnostics when both template parsers fail', () => {
      const document = createDocument('<div class="card"></div>')
      const reference = createReference()

      vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
        throw new Error('Authored parser failure')
      })

      vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
        throw new Error('Transformed parser failure')
      })

      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('failed')
      expect(result.classReferences).toEqual([])
      expect(result).not.toHaveProperty('elements')

      expect(result.diagnostics.map(({ code }) => code)).toEqual([
        'angular-template-parse-failed',
        'angular-template-parse-failed',
      ])

      expect(result.diagnostics[0]?.message).toContain('Authored parser failure')
      expect(result.diagnostics[1]?.message).toContain('Transformed parser failure')
    })
  })

  describe('language validation', () => {
    it('accepts HTML when the reference language is unspecified', () => {
      const document = createDocument('<div class="card"></div>')
      const { languageId, ...reference } = createReference()

      expect(languageId).toBe('html')

      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
      expect(result.elements).toHaveLength(1)

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
        },
      ])
    })

    it.each(['css', 'typescript', 'javascript', 'vue', 'svelte', 'pug'])(
      'rejects document language %s even when the reference specifies HTML',
      (languageId) => {
        const document = createDocument('<div class="card"></div>', languageId)
        const reference = createReference()

        expect(analyzeAngularExternalTemplate(document, reference)).toEqual({
          documentUri: document.uri,
          status: 'failed',
          classReferences: [],
          diagnostics: [
            {
              code: 'angular-template-language-unsupported',
              severity: 'error',
              message: `Unsupported template language: ${languageId}`,
              source: 'angular',
              location: reference.location,
            },
          ],
        })
      },
    )

    it.each(['css', 'typescript', 'javascript', 'vue', 'svelte', 'pug'])(
      'rejects reference language %s even when the document is HTML',
      (languageId) => {
        const document = createDocument('<div class="card"></div>')
        const reference: ExternalTemplateReference = {
          ...createReference(),
          languageId,
        }

        expect(analyzeAngularExternalTemplate(document, reference)).toEqual({
          documentUri: document.uri,
          status: 'failed',
          classReferences: [],
          diagnostics: [
            {
              code: 'angular-template-language-unsupported',
              severity: 'error',
              message: `Unsupported template language: ${languageId}`,
              source: 'angular',
              location: reference.location,
            },
          ],
        })
      },
    )

    it('rejects unsupported documents when the reference language is unspecified', () => {
      const document = createDocument('.card {}', 'css')
      const { languageId, ...reference } = createReference()

      expect(languageId).toBe('html')

      expect(analyzeAngularExternalTemplate(document, reference)).toEqual({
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

    it('prioritizes the actual document language when both languages are unsupported', () => {
      const document = createDocument('.card {}', 'css')
      const reference: ExternalTemplateReference = {
        ...createReference(),
        languageId: 'pug',
      }

      expect(analyzeAngularExternalTemplate(document, reference)).toEqual({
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
  })

  describe('successful contextual analysis', () => {
    it.each(['', '   ', '<!-- Comment -->', 'Plain text', '{{ value }}'])(
      'returns complete empty findings for %j',
      (content) => {
        const document = createDocument(content)
        const reference = createReference()

        expect(analyzeAngularExternalTemplate(document, reference)).toEqual({
          documentUri: document.uri,
          status: 'complete',
          classReferences: [],
          inlineStyles: [],
          componentReferences: [],
          elements: [],
          diagnostics: [],
        })
      },
    )

    it('preserves authored markup and component ownership', () => {
      const document = createDocument(
        '<article class="card"><span [class.active]="enabled"></span></article>',
      )
      const reference = createReference()
      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.documentUri).toBe(document.uri)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.elements).toMatchObject([
        {
          tagName: 'article',
          component: reference.component,
          children: [
            {
              tagName: 'span',
              component: reference.component,
            },
          ],
        },
      ])

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
        },
        {
          kind: 'possible',
          name: 'active',
          component: reference.component,
        },
      ])

      expect(result.classReferences.map(({ location }) => read(document, location))).toEqual([
        'card',
        'active',
      ])

      const element = result.elements?.[0]

      if (element?.origin !== 'authored') {
        throw new Error('Expected an authored root element')
      }

      expect(read(document, element.location)).toBe(document.content)
      expect(element.component?.uri).not.toBe(document.uri)
    })

    it('preserves original locations for decoded attribute values', () => {
      const document = createDocument('<div class="c&#97;rd" [class.active]="enabled"></div>')
      const reference = createReference()
      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.classReferences).toMatchObject([
        { kind: 'static', name: 'card', component: reference.component },
        { kind: 'possible', name: 'active', component: reference.component },
      ])

      expect(result.classReferences.map(({ location }) => read(document, location))).toEqual([
        'c&#97;rd',
        'active',
      ])
    })

    it('preserves unresolved class expressions without marking analysis partial', () => {
      const document = createDocument('<div class="card" [class]="classes"></div>')
      const reference = createReference()
      const result = analyzeAngularExternalTemplate(document, reference)

      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])

      expect(result.classReferences).toMatchObject([
        {
          kind: 'static',
          name: 'card',
          component: reference.component,
        },
        {
          kind: 'unresolved',
          expression: 'classes',
          component: reference.component,
        },
      ])

      expect(result.classReferences.map(({ location }) => read(document, location))).toEqual([
        'card',
        'classes',
      ])
    })

    it('analyzes the same template independently for different component owners', () => {
      const document = createDocument('<div class="shared"><span class="child"></span></div>')
      const firstReference = createReference('FirstComponent')
      const secondReference = createReference('SecondComponent')

      const first = analyzeAngularExternalTemplate(document, firstReference)
      const second = analyzeAngularExternalTemplate(document, secondReference)

      expect(first.status).toBe('complete')
      expect(second.status).toBe('complete')
      expect(first.diagnostics).toEqual([])
      expect(second.diagnostics).toEqual([])
      expect(first.documentUri).toBe(second.documentUri)
      expect(firstReference.component).not.toEqual(secondReference.component)

      expect(first.classReferences).toEqual(
        second.classReferences.map((reference) => ({
          ...reference,
          component: firstReference.component,
        })),
      )

      expect(first.elements).toMatchObject([
        {
          component: firstReference.component,
          children: [{ component: firstReference.component }],
        },
      ])

      expect(second.elements).toMatchObject([
        {
          component: secondReference.component,
          children: [{ component: secondReference.component }],
        },
      ])
    })
  })
})
