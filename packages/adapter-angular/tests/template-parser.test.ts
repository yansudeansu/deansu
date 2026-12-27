import * as compiler from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { parseAngularTemplate } from '../src/template-parser.js'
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

describe('parseAngularTemplate', () => {
  it('parses an empty template successfully', () => {
    const result = parseAngularTemplate(external(''))

    expect(result.authored?.rootNodes).toEqual([])
    expect(result.transformed?.nodes).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('preserves both parser results', () => {
    const result = parseAngularTemplate(external('<div class="card"></div>'))

    expect(result.authored?.rootNodes).toHaveLength(1)
    expect(result.transformed?.nodes).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it('preserves authored elements', () => {
    const result = parseAngularTemplate(external('<article class="card"></article>'))

    const node = result.authored?.rootNodes[0]

    expect(node).toBeInstanceOf(compiler.Element)

    if (!(node instanceof compiler.Element)) {
      throw new Error('Expected authored Angular element')
    }

    expect(node.name).toBe('article')
    expect(node.attrs[0]?.name).toBe('class')
    expect(node.attrs[0]?.value).toBe('card')
  })

  it('preserves transformed binding expressions', () => {
    const result = parseAngularTemplate(external('<div [class.active]="true"></div>'))

    const node = result.transformed?.nodes[0]

    expect(node).toBeInstanceOf(compiler.TmplAstElement)

    if (!(node instanceof compiler.TmplAstElement)) {
      throw new Error('Expected transformed Angular element')
    }

    expect(node.inputs).toHaveLength(1)
    expect(node.inputs[0]?.name).toBe('active')
    expect(node.inputs[0]?.type).toBe(compiler.BindingType.Class)
    expect(result.diagnostics).toEqual([])
  })

  it('preserves authored and transformed whitespace', () => {
    const result = parseAngularTemplate(external('<div>  card  </div>'))

    const authored = result.authored?.rootNodes[0]
    const transformed = result.transformed?.nodes[0]

    if (!(authored instanceof compiler.Element)) {
      throw new Error('Expected authored Angular element')
    }

    if (!(transformed instanceof compiler.TmplAstElement)) {
      throw new Error('Expected transformed Angular element')
    }

    const authoredText = authored.children[0]
    const transformedText = transformed.children[0]

    if (!(authoredText instanceof compiler.Text)) {
      throw new Error('Expected authored text')
    }

    if (!(transformedText instanceof compiler.TmplAstText)) {
      throw new Error('Expected transformed text')
    }

    expect(authoredText.value).toBe('  card  ')
    expect(transformedText.value).toBe('  card  ')
  })

  it('preserves authored structural directive elements', () => {
    const result = parseAngularTemplate(external('<div *ngIf="visible" class="card"></div>'))

    expect(result.authored?.rootNodes[0]).toBeInstanceOf(compiler.Element)

    expect(result.transformed?.nodes[0]).toBeInstanceOf(compiler.TmplAstTemplate)

    expect(result.diagnostics).toEqual([])
  })

  it.each([
    '@if (visible) { <div></div> }',
    '@for (item of items; track item) { <div></div> }',
    '@switch (value) { @case (1) { <div></div> } }',
    '@defer { <div></div> } @placeholder { <span></span> }',
    '@let value = 42;',
    '<ng-template><div></div></ng-template>',
    '<div>{count, plural, =0 {None} other {Items}}</div>',
  ])('supports Angular template syntax: %s', (content) => {
    const result = parseAngularTemplate(external(content))

    expect(result.authored?.rootNodes.length).toBeGreaterThan(0)

    expect(result.transformed?.nodes.length).toBeGreaterThan(0)

    expect(result.diagnostics).toEqual([])
  })

  it('does not introduce independent HTML validation errors', () => {
    const result = parseAngularTemplate(external('<div class="card">'))

    expect(result.authored).toBeDefined()
    expect(result.transformed).toBeDefined()
    expect(result.diagnostics).toEqual([])
  })
})

describe('template parser diagnostic recovery', () => {
  it.each([
    ['<div></span></div>', 1],
    ['<div class="card></div>', 1],
    ['<div class="card&unknown;surface"></div>', 2],
    ['@if (visible) { <div></div>', 1],
  ] as const)('deduplicates shared parser diagnostics: %s', (content, count) => {
    const result = parseAngularTemplate(external(content))

    expect(result.authored).toBeDefined()
    expect(result.transformed).toBeDefined()
    expect(result.authored?.errors).toHaveLength(count)
    expect(result.transformed?.errors).toHaveLength(count)
    expect(result.diagnostics).toHaveLength(count)
  })

  it.each([
    ['<div [class.active]="("></div>', 2],
    ['<div class="card {{ }}"></div>', 1],
    ['@else { <div></div> }', 1],
    ['<div *ngIf="visible" *ngFor="let item of items"></div>', 1],
    ['@let value = ;', 1],
  ] as const)('preserves transformed-only diagnostics: %s', (content, count) => {
    const result = parseAngularTemplate(external(content))

    expect(result.authored?.errors).toEqual([])
    expect(result.transformed?.errors).toHaveLength(count)
    expect(result.diagnostics).toHaveLength(count)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic.code).toBe('angular-template-parse-error')

      expect(diagnostic.severity).toBe('error')
    }
  })

  it('preserves distinct errors at the same location', () => {
    const result = parseAngularTemplate(external('<div [class.active]="("></div>'))

    expect(result.diagnostics).toHaveLength(2)

    expect(result.diagnostics[0]?.message).not.toBe(result.diagnostics[1]?.message)

    expect(result.diagnostics[0]?.location).toEqual(result.diagnostics[1]?.location)
  })

  it('preserves authored-first diagnostic ordering', () => {
    const result = parseAngularTemplate(external('<div [class.active]="("></div><span></article>'))

    expect(result.diagnostics).toHaveLength(3)

    expect(result.diagnostics[0]?.message).toContain('Unexpected closing tag')

    expect(result.diagnostics[1]?.message).toContain('Unexpected end of expression')

    expect(result.diagnostics[2]?.message).toContain('Missing closing parentheses')
  })

  it('retains valid authored nodes alongside malformed bindings', () => {
    const result = parseAngularTemplate(
      external('<article class="card"></article><div [class]="("></div>'),
    )

    expect(result.authored?.rootNodes).toHaveLength(2)
    expect(result.transformed?.nodes).toHaveLength(2)
    expect(result.diagnostics).toHaveLength(2)
  })

  it('preserves authored entity ranges', () => {
    const source = external('<div [class]="&#32;&#32;("></div>')

    const result = parseAngularTemplate(source)

    expect(result.diagnostics).toHaveLength(2)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic.location).toEqual(source.location(14, 25))
    }
  })

  it('preserves multiline diagnostic locations', () => {
    const source = external('<div>\r\n  <span [class]="("></span>\r\n</div>')

    const result = parseAngularTemplate(source)

    expect(result.diagnostics).toHaveLength(2)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic.location).toEqual(source.location(24, 25))

      expect(diagnostic.location?.range.start.line).toBe(1)
    }
  })
})

describe('template parser failure isolation', () => {
  it('retains the transformed result after an authored parser exception', () => {
    vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
      throw new Error('Authored parser failure')
    })

    const result = parseAngularTemplate(external('<div></div>'))

    expect(result.authored).toBeUndefined()
    expect(result.transformed?.nodes).toHaveLength(1)

    expect(result.diagnostics).toEqual([
      {
        code: 'angular-template-parse-failed',
        severity: 'error',
        message: 'Angular authored template parsing failed: Authored parser failure',
        source: 'angular',
      },
    ])
  })

  it('retains the authored result after a transformed parser exception', () => {
    vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
      throw new Error('Transformed parser failure')
    })

    const result = parseAngularTemplate(external('<div></div>'))

    expect(result.authored?.rootNodes).toHaveLength(1)
    expect(result.transformed).toBeUndefined()

    expect(result.diagnostics).toEqual([
      {
        code: 'angular-template-parse-failed',
        severity: 'error',
        message: 'Angular transformed template parsing failed: Transformed parser failure',
        source: 'angular',
      },
    ])
  })

  it('preserves both unexpected parser failures', () => {
    vi.spyOn(compiler.HtmlParser.prototype, 'parse').mockImplementationOnce(() => {
      throw new Error('Authored parser failure')
    })

    vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
      throw new Error('Transformed parser failure')
    })

    const result = parseAngularTemplate(external('<div></div>'))

    expect(result.authored).toBeUndefined()
    expect(result.transformed).toBeUndefined()

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'angular-template-parse-failed',
      'angular-template-parse-failed',
    ])
  })

  it('preserves reported errors alongside unexpected failures', () => {
    vi.mocked(compiler.parseTemplate).mockImplementationOnce(() => {
      throw new Error('Transformed parser failure')
    })

    const result = parseAngularTemplate(external('<div></span></div>'))

    expect(result.authored?.errors).toHaveLength(1)
    expect(result.transformed).toBeUndefined()

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'angular-template-parse-error',
      'angular-template-parse-failed',
    ])
  })
})

describe('inline template parser integration', () => {
  it('maps deduplicated diagnostics to original TypeScript source', () => {
    const document: SourceDocument = {
      uri: 'file:///card.component.ts',
      languageId: 'typescript',
      content: [
        "import { Component } from '@angular/core'",
        String.raw`@Component({ template: '<div>\n</sp\u0061n></div>' })`,
        'class CardComponent {}',
      ].join('\n'),
    }

    const parsed = parseAngularDocument(document)

    expect(parsed.diagnostics).toEqual([])

    if (!parsed.ast) {
      throw new Error('Expected parsed component document')
    }

    const angularSource = createAngularSource(document)
    const components = discoverComponents(parsed.ast, angularSource)
    const component = components[0]

    if (!component) {
      throw new Error('Expected Angular component')
    }

    const analysis = analyzeComponent(component, angularSource)

    if (!analysis.inlineTemplate) {
      throw new Error('Expected inline template')
    }

    const source = createInlineTemplateSource(document, analysis.inlineTemplate)

    const result = parseAngularTemplate(source)

    expect(result.authored?.errors).toHaveLength(1)
    expect(result.transformed?.errors).toHaveLength(1)
    expect(result.diagnostics).toHaveLength(1)

    const location = result.diagnostics[0]?.location
    const raw = String.raw`</sp\u0061n>`
    const start = document.content.indexOf(raw)

    expect(location?.uri).toBe(document.uri)
    expect(location?.range.start.offset).toBe(start)
    expect(location?.range.end.offset).toBe(start + raw.length)
    expect(location?.range.start.line).toBe(1)
    expect(location?.range.end.line).toBe(1)
  })
})
