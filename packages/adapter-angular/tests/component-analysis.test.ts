import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'

function analyzeDocument(content: string, allowDiagnostics = false) {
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
  const results = components.map((component) => analyzeComponent(component, source))

  function read(location: SourceLocation) {
    expect(location.uri).toBe(document.uri)

    return source.read(location.range.start.offset, location.range.end.offset)
  }

  return {
    document,
    components,
    results,
    read,
    parserDiagnostics: parsed.diagnostics,
  }
}

function analyze(properties: string) {
  const analysis = analyzeDocument(`
import { Component } from '@angular/core'

@Component({ ${properties} })
class CardComponent {}
`)

  expect(analysis.results).toHaveLength(1)

  const result = analysis.results[0]

  if (!result) {
    throw new Error('Expected an Angular component analysis')
  }

  return { ...analysis, result }
}

describe('Complete Angular component metadata analysis', () => {
  it('combines inline templates and inline and external stylesheets', () => {
    const { result, components, read } = analyze(`
      template: '<div class="card"></div>',
      styles: ['.card {}', '.surface {}'],
      styleUrl: './shared.css'
    `)

    expect(result.diagnostics).toEqual([])
    expect(result.declaration).toBe(components[0]?.declaration)
    expect(result.declaration.name).toBe('CardComponent')

    expect(result.inlineTemplate?.value).toBe('<div class="card"></div>')
    expect(result.inlineTemplate?.component).toEqual(result.declaration.location)

    expect(result.externalTemplateReferences).toEqual([])

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual([
      '.card {}',
      '.surface {}',
    ])

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(result.externalStyleReferences[0]?.specifier).toBe('./shared.css')

    for (const resource of [...result.styleBlocks, ...result.externalStyleReferences]) {
      expect(resource.component).toEqual(result.declaration.location)
      expect(resource.scopes).toEqual([{ kind: 'component', owner: result.declaration.location }])
    }
  })

  it('combines external templates and plural external stylesheets', () => {
    const { result, read } = analyze(`
      templateUrl: './card.html',
      styles: '.card {}',
      styleUrls: ['./first.css', './second.scss']
    `)

    expect(result.diagnostics).toEqual([])
    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toHaveLength(1)

    const template = result.externalTemplateReferences[0]

    expect(template).toMatchObject({
      specifier: './card.html',
      languageId: 'html',
      component: result.declaration.location,
    })

    expect(
      result.externalStyleReferences.map((reference) => ({
        specifier: reference.specifier,
        languageId: reference.languageId,
        component: reference.component,
      })),
    ).toEqual([
      {
        specifier: './first.css',
        languageId: 'css',
        component: result.declaration.location,
      },
      {
        specifier: './second.scss',
        languageId: 'scss',
        component: result.declaration.location,
      },
    ])

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual(['.card {}'])
  })

  it('preserves decoded content mappings across extraction stages', () => {
    const { result, read } = analyze(String.raw`
      template: '<div>\n</div>',
      styles: '.card {\ncolor: red;\n}',
      styleUrl: './shared\x2ecss'
    `)

    expect(result.diagnostics).toEqual([])

    const template = result.inlineTemplate
    const style = result.styleBlocks[0]
    const reference = result.externalStyleReferences[0]

    if (!template || !style || !reference) {
      throw new Error('Expected all three resource findings')
    }

    expect(template.value).toBe('<div>\n</div>')
    expect(template.mappedContent?.value).toBe(template.value)
    expect(read(template.contentLocation)).toBe(String.raw`<div>\n</div>`)

    expect(style.mappedContent?.value).toBe('.card {\ncolor: red;\n}')
    expect(read(style.location)).toBe(String.raw`.card {\ncolor: red;\n}`)

    expect(reference.specifier).toBe('./shared.css')
    expect(read(reference.specifierLocation)).toBe(String.raw`./shared\x2ecss`)
  })

  it('preserves empty inline templates and stylesheets', () => {
    const { result } = analyze("template: '', styles: ['']")

    expect(result.diagnostics).toEqual([])
    expect(result.inlineTemplate?.value).toBe('')
    expect(result.styleBlocks).toHaveLength(1)

    const location = result.styleBlocks[0]?.location

    expect(location?.range.start.offset).toBe(location?.range.end.offset)
  })
})

describe('Components without resource metadata', () => {
  it.each([
    '',
    "selector: 'app-card'",
    'standalone: true',
    'imports: [OtherComponent]',
    'encapsulation: dynamicEncapsulation',
    'styles: [], styleUrls: []',
  ])('preserves component identity for: %s', (properties) => {
    const { result, components } = analyze(properties)

    expect(result).toEqual({
      declaration: components[0]?.declaration,
      classBindingScope: properties === 'standalone: true' ? 'native' : 'unknown',
      externalTemplateReferences: [],
      styleBlocks: [],
      externalStyleReferences: [],
      diagnostics: [],
    })
  })
})

describe('Unresolved Angular component metadata', () => {
  it.each([
    ['@Component(metadata)', 'angular-unsupported-component-metadata'],
    ['@Component(getMetadata())', 'angular-unsupported-component-metadata'],
    ['@Component(...args)', 'angular-unsupported-component-metadata'],
    ['@Component([])', 'angular-unsupported-component-metadata'],
    ['@Component()', 'angular-invalid-component-metadata'],
    ['@Component({}, {})', 'angular-invalid-component-metadata'],
    ['@Component({}) @Component({})', 'angular-ambiguous-component-metadata'],
  ])('preserves identity for %s', (decorators, code) => {
    const { results, components } = analyzeDocument(`
import { Component } from '@angular/core'

${decorators}
class CardComponent {}
`)

    expect(results).toHaveLength(1)

    const result = results[0]

    if (!result) {
      throw new Error('Expected an Angular component analysis')
    }

    expect(result.declaration).toBe(components[0]?.declaration)
    expect(result.declaration.name).toBe('CardComponent')
    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])

    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]).toMatchObject({
      code,
      source: 'angular',
    })
  })
})

describe('Independent resource extraction', () => {
  it('preserves stylesheets when an inline template is unsupported', () => {
    const { result } = analyze(`
      template: getTemplate(),
      styles: ['.card {}', dynamicStyle],
      styleUrl: './shared.css'
    `)

    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'angular-unsupported-inline-template',
      'angular-unsupported-inline-style',
    ])
  })

  it('preserves stylesheets when an external template is unsupported', () => {
    const { result } = analyze(`
      templateUrl: dynamicTemplate,
      styles: '.card {}',
      styleUrl: './shared.css'
    `)

    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'angular-unsupported-external-template',
    ])
  })

  it('preserves templates and external styles when inline styles are unsupported', () => {
    const { result } = analyze(`
      template: '<div></div>',
      styles: dynamicStyles,
      styleUrl: './shared.css'
    `)

    expect(result.inlineTemplate?.value).toBe('<div></div>')
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.diagnostics.map(({ code }) => code)).toEqual(['angular-unsupported-inline-style'])
  })

  it('preserves templates and inline styles when external styles are unsupported', () => {
    const { result } = analyze(`
      templateUrl: './card.html',
      styles: '.card {}',
      styleUrls: dynamicStyles
    `)

    expect(result.externalTemplateReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toEqual([])

    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'angular-unsupported-external-style-array',
    ])
  })

  it('preserves partial findings from both stylesheet extractors', () => {
    const { result, read } = analyze(`
      template: '<div></div>',
      styles: [dynamicStyle, '.card {}', ...sharedStyles],
      styleUrls: ['./first.css', dynamicUrl, './last.scss']
    `)

    expect(result.inlineTemplate?.value).toBe('<div></div>')

    expect(result.styleBlocks.map((block) => read(block.location))).toEqual(['.card {}'])

    expect(result.externalStyleReferences.map(({ specifier }) => specifier)).toEqual([
      './first.css',
      './last.scss',
    ])

    expect(
      result.diagnostics.map((diagnostic) => ({
        code: diagnostic.code,
        location: diagnostic.location ? read(diagnostic.location) : undefined,
      })),
    ).toEqual([
      {
        code: 'angular-unsupported-inline-style',
        location: 'dynamicStyle',
      },
      {
        code: 'angular-unsupported-inline-style',
        location: '...sharedStyles',
      },
      {
        code: 'angular-unsupported-external-style',
        location: 'dynamicUrl',
      },
    ])
  })
})

describe('Ambiguous Angular resource metadata', () => {
  it('reports template ambiguity once and preserves stylesheets', () => {
    const { result } = analyze(`
      template: '<div></div>',
      templateUrl: './card.html',
      styles: '.card {}',
      styleUrl: './shared.css'
    `)

    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'angular-ambiguous-template-source',
    ])
  })

  it('reports external stylesheet ambiguity once and preserves other resources', () => {
    const { result } = analyze(`
      templateUrl: './card.html',
      styles: '.card {}',
      styleUrl: './first.css',
      styleUrls: ['./second.css']
    `)

    expect(result.externalTemplateReferences).toHaveLength(1)
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toEqual([])

    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'angular-ambiguous-external-style-source',
    ])
  })

  it('reports independent ambiguities without duplicate diagnostics', () => {
    const { result } = analyze(`
      template: '<div></div>',
      templateUrl: './card.html',
      styles: '.card {}',
      styles: '.surface {}',
      styleUrl: './first.css',
      styleUrls: ['./second.css']
    `)

    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])

    expect(result.diagnostics.map(({ code }) => code)).toEqual([
      'angular-ambiguous-template-source',
      'angular-duplicate-metadata-property',
      'angular-ambiguous-external-style-source',
    ])
  })

  it('preserves related locations from source resolution diagnostics', () => {
    const { result, read } = analyze(`
      templateUrl: './card.html',
      template: '<div></div>'
    `)

    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    if (!diagnostic?.location) {
      throw new Error('Expected a diagnostic location')
    }

    expect(read(diagnostic.location)).toBe("templateUrl: './card.html'")

    expect(diagnostic.relatedLocations?.map(read)).toEqual(["template: '<div></div>'"])
  })

  it('preserves distinct property diagnostics for unknown assignments', () => {
    const { result } = analyze('...sharedMetadata')

    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])

    expect(result.diagnostics).toHaveLength(5)

    for (const diagnostic of result.diagnostics) {
      expect(diagnostic.code).toBe('angular-unresolved-metadata-property')
    }

    expect(new Set(result.diagnostics.map(({ message }) => message)).size).toBe(5)

    for (const name of ['template', 'templateUrl', 'styles', 'styleUrl', 'styleUrls']) {
      expect(
        result.diagnostics.filter(({ message }) => message.includes(`"${name}"`)),
      ).toHaveLength(1)
    }
  })

  it('preserves independently resolved styles after an unknown assignment', () => {
    const { result } = analyze(`
      ...sharedMetadata,
      styles: '.card {}'
    `)

    expect(result.styleBlocks).toHaveLength(1)
    expect(result).not.toHaveProperty('inlineTemplate')
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toHaveLength(5)
    expect(result.styleBlocks[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })
})

describe('Multiple Angular component analyses', () => {
  it('keeps resources and diagnostics isolated by component', () => {
    const { results, components } = analyzeDocument(`
import { Component } from '@angular/core'

@Component({
  template: '<div></div>',
  styleUrl: './shared.css'
})
class FirstComponent {}

@Component(dynamicMetadata)
class SecondComponent {}

@Component({
  templateUrl: './third.html',
  styles: ['.third {}', dynamicStyle],
  styleUrls: ['./shared.css']
})
class ThirdComponent {}
`)

    expect(results).toHaveLength(3)

    expect(results.map(({ declaration }) => declaration.name)).toEqual([
      'FirstComponent',
      'SecondComponent',
      'ThirdComponent',
    ])

    const [first, second, third] = results

    if (!first || !second || !third) {
      throw new Error('Expected three component analyses')
    }

    expect(first.declaration).toBe(components[0]?.declaration)
    expect(second.declaration).toBe(components[1]?.declaration)
    expect(third.declaration).toBe(components[2]?.declaration)

    expect(first.diagnostics).toEqual([])
    expect(first.inlineTemplate?.value).toBe('<div></div>')
    expect(first.externalStyleReferences).toHaveLength(1)

    expect(second.diagnostics.map(({ code }) => code)).toEqual([
      'angular-unsupported-component-metadata',
    ])
    expect(second.styleBlocks).toEqual([])
    expect(second.externalStyleReferences).toEqual([])

    expect(third.diagnostics.map(({ code }) => code)).toEqual(['angular-unsupported-inline-style'])
    expect(third.externalTemplateReferences).toHaveLength(1)
    expect(third.styleBlocks).toHaveLength(1)
    expect(third.externalStyleReferences).toHaveLength(1)

    expect(first.externalStyleReferences[0]?.component).toEqual(first.declaration.location)
    expect(third.externalStyleReferences[0]?.component).toEqual(third.declaration.location)
    expect(first.declaration.location).not.toEqual(third.declaration.location)
  })

  it('preserves anonymous component ownership', () => {
    const { results } = analyzeDocument(`
import { Component as NgComponent } from '@angular/core'

@NgComponent({
  template: '<div></div>',
  styles: '.card {}',
  styleUrl: './shared.css'
})
export default class {}
`)

    expect(results).toHaveLength(1)

    const result = results[0]

    if (!result) {
      throw new Error('Expected an Angular component analysis')
    }

    expect(result.declaration.name).toBeUndefined()
    expect(result.diagnostics).toEqual([])
    expect(result.inlineTemplate?.component).toEqual(result.declaration.location)
    expect(result.styleBlocks[0]?.component).toEqual(result.declaration.location)
    expect(result.externalStyleReferences[0]?.component).toEqual(result.declaration.location)
  })

  it('does not duplicate document parser diagnostics', () => {
    const { results, parserDiagnostics } = analyzeDocument(
      `
import { Component } from '@angular/core'

const duplicate = 1
const duplicate = 2

@Component({ template: '<div></div>' })
class FirstComponent {}

@Component({ styleUrl: './shared.css' })
class SecondComponent {}
`,
      true,
    )

    expect(parserDiagnostics).toHaveLength(1)
    expect(parserDiagnostics[0]?.code).toBe('angular-parse-error')

    expect(results).toHaveLength(2)

    for (const result of results) {
      expect(result.diagnostics).toEqual([])
    }
  })
})

describe('Angular view encapsulation', () => {
  function analyzeEncapsulation(imports: string, properties: string) {
    const { results, read } = analyzeDocument(`
import { Component } from '@angular/core'
${imports}

@Component({
  styles: '.card {}',
  styleUrl: './shared.css',
  ${properties}
})
class CardComponent {}
`)

    const result = results[0]

    if (!result) {
      throw new Error('Expected an Angular component analysis')
    }

    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toHaveLength(1)

    const resources = [...result.styleBlocks, ...result.externalStyleReferences]

    for (const resource of resources) {
      expect(resource.component).toEqual(result.declaration.location)
    }

    return { result, resources, read }
  }

  it.each([
    ['', 'component'],
    ['encapsulation: 0', 'component'],
    ['encapsulation: 2', 'global'],
    ['encapsulation: 3', 'shadow-root'],
    ['encapsulation: 4', 'shadow-root'],
  ] as const)('resolves %s to %s', (properties, kind) => {
    const { result, resources } = analyzeEncapsulation('', properties)

    expect(result.diagnostics).toEqual([])

    const scope = kind === 'global' ? { kind } : { kind, owner: result.declaration.location }

    for (const resource of resources) {
      expect(resource.scopes).toEqual([scope])
    }
  })

  it.each([
    ['Emulated', 'component'],
    ['None', 'global'],
    ['ShadowDom', 'shadow-root'],
    ['ExperimentalIsolatedShadowDom', 'shadow-root'],
  ] as const)('resolves the imported enum member %s', (member, kind) => {
    const { result, resources } = analyzeEncapsulation(
      "import { ViewEncapsulation } from '@angular/core'",
      `encapsulation: ViewEncapsulation.${member}`,
    )

    expect(result.diagnostics).toEqual([])

    for (const resource of resources) {
      expect(resource.scopes).toEqual([
        kind === 'global' ? { kind } : { kind, owner: result.declaration.location },
      ])
    }
  })

  it.each([
    ["import { ViewEncapsulation as Encapsulation } from '@angular/core'", 'Encapsulation.None'],
    ["import * as ng from '@angular/core'", 'ng.ViewEncapsulation.None'],
    ['import { "ViewEncapsulation" as Encapsulation } from "@angular/core"', 'Encapsulation.None'],
  ])('recognizes imported aliases: %s', (imports, expression) => {
    const { result, resources } = analyzeEncapsulation(imports, `encapsulation: ${expression}`)

    expect(result.diagnostics).toEqual([])

    for (const resource of resources) {
      expect(resource.scopes).toEqual([{ kind: 'global' }])
    }
  })

  it.each([
    ['', 'ViewEncapsulation.None'],
    ['', 'dynamicEncapsulation'],
    ['', 'getEncapsulation()'],
    ['', '1'],
    ['', '99'],
    ['', "'None'"],
    ['', 'null'],
    ['', 'undefined'],
    ["import { ViewEncapsulation } from './other'", 'ViewEncapsulation.None'],
    ["import type { ViewEncapsulation } from '@angular/core'", 'ViewEncapsulation.None'],
    ["import { type ViewEncapsulation } from '@angular/core'", 'ViewEncapsulation.None'],
    ["import { ViewEncapsulation } from '@angular/core'", 'ViewEncapsulation.Unsupported'],
    ["import { ViewEncapsulation } from '@angular/core'", 'ViewEncapsulation["None"]'],
    ["import * as ng from './other'", 'ng.ViewEncapsulation.None'],
  ])('preserves unresolved encapsulation: %s %s', (imports, expression) => {
    const { result, resources, read } = analyzeEncapsulation(
      imports,
      `encapsulation: ${expression}`,
    )

    for (const resource of resources) {
      expect(resource.scopes).toEqual([{ kind: 'unknown' }])
    }

    expect(result.diagnostics).toHaveLength(1)

    const diagnostic = result.diagnostics[0]

    expect(diagnostic).toMatchObject({
      code: 'angular-unresolved-encapsulation',
      severity: 'warning',
      source: 'angular',
    })

    expect(diagnostic?.location && read(diagnostic.location)).toBe(expression)
  })

  it('preserves unknown scopes for duplicate encapsulation metadata', () => {
    const { result, resources } = analyzeEncapsulation('', 'encapsulation: 0, encapsulation: 2')

    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-duplicate-metadata-property')

    for (const resource of resources) {
      expect(resource.scopes).toEqual([{ kind: 'unknown' }])
    }
  })

  it('preserves unknown scopes for unsupported encapsulation properties', () => {
    const { result, resources } = analyzeEncapsulation('', 'encapsulation() { return 2 }')

    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('angular-unsupported-metadata-property')

    for (const resource of resources) {
      expect(resource.scopes).toEqual([{ kind: 'unknown' }])
    }
  })
})
