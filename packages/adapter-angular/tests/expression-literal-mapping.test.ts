import {
  ASTWithSource,
  Element,
  HtmlParser,
  LiteralMap,
  LiteralPrimitive,
  RecursiveAstVisitor,
  TemplateLiteral,
  TmplAstRecursiveVisitor,
  parseTemplate,
  tmplAstVisitAll,
} from '@angular/compiler'
import type { TmplAstBoundAttribute } from '@angular/compiler'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import {
  createMapPropertySource,
  createStringLiteralSource,
  createTemplateLiteralSource,
} from '../src/expression-literal-mapping.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
} from '../src/template-source-mapping.js'
import type { AngularTemplateSource } from '../src/template-source-mapping.js'

type MapProperty = Extract<LiteralMap['keys'][number], { kind: 'property' }>

class ExpressionCollector extends RecursiveAstVisitor {
  readonly literals: LiteralPrimitive[] = []
  readonly templateLiterals: TemplateLiteral[] = []
  readonly properties: MapProperty[] = []

  override visitLiteralPrimitive(ast: LiteralPrimitive): void {
    this.literals.push(ast)
  }

  override visitTemplateLiteral(ast: TemplateLiteral, context: unknown): void {
    this.templateLiterals.push(ast)
    super.visitTemplateLiteral(ast, context)
  }

  override visitLiteralMap(ast: LiteralMap, context: unknown): void {
    for (const key of ast.keys) {
      if (key.kind === 'property') {
        this.properties.push(key)
      }
    }

    super.visitLiteralMap(ast, context)
  }
}

class BindingCollector extends TmplAstRecursiveVisitor {
  readonly attributes: TmplAstBoundAttribute[] = []

  override visitBoundAttribute(attribute: TmplAstBoundAttribute): void {
    this.attributes.push(attribute)
  }
}

function collect(source: AngularTemplateSource) {
  const { content, uri } = source.document

  const authored = new HtmlParser().parse(content, uri)

  expect(authored.errors).toEqual([])

  const element = authored.rootNodes.find((node): node is Element => node instanceof Element)

  const attribute = element?.attrs[0]

  if (!attribute) {
    throw new Error('Expected authored Angular attribute')
  }

  const valueSource = createAttributeValueSource(attribute, source)

  if (!valueSource) {
    throw new Error('Expected mapped Angular attribute value')
  }

  const transformed = parseTemplate(content, uri, {
    preserveWhitespaces: true,
    alwaysAttemptHtmlToR3AstConversion: true,
  })

  expect(transformed.errors ?? []).toEqual([])

  const bindings = new BindingCollector()

  tmplAstVisitAll(bindings, transformed.nodes)

  expect(bindings.attributes).toHaveLength(1)

  const wrapped = bindings.attributes[0]?.value

  if (!(wrapped instanceof ASTWithSource)) {
    throw new Error('Expected Angular expression source')
  }

  expect(wrapped.errors).toEqual([])
  expect(wrapped.source).toBe(valueSource.value)

  const expressions = new ExpressionCollector()

  wrapped.ast.visit(expressions)

  return {
    valueSource,
    literals: expressions.literals,
    templateLiterals: expressions.templateLiterals,
    properties: expressions.properties,
  }
}

function external(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content: `<div [ngClass]="${expression}"></div>`,
  }

  return {
    document,
    ...collect(createExternalTemplateSource(document)),
  }
}

function inline(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: [
      "import { Component } from '@angular/core'",
      `@Component({ template: ${expression} })`,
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

  expect(components).toHaveLength(1)

  const component = components[0]

  if (!component) {
    throw new Error('Expected Angular component')
  }

  const analysis = analyzeComponent(component, angularSource)

  expect(analysis.diagnostics).toEqual([])

  if (!analysis.inlineTemplate) {
    throw new Error('Expected inline template')
  }

  return {
    document,
    ...collect(createInlineTemplateSource(document, analysis.inlineTemplate)),
  }
}

function requiredLiteral(expression: string) {
  const result = external(expression)
  const literal = result.literals[0]

  if (!literal) {
    throw new Error('Expected Angular literal')
  }

  const literalSource = createStringLiteralSource(literal, result.valueSource)

  if (!literalSource) {
    throw new Error('Expected mapped Angular literal')
  }

  return { ...result, literalSource }
}

describe('createStringLiteralSource', () => {
  it.each([
    ["'card'", 'card', 'card'],
    ['&quot;card&quot;', 'card', 'card'],
    ["  'card'  ", 'card', 'card'],
    ["\t\t'card'\t", 'card', 'card'],
    ["\n  'card'\n", 'card', 'card'],
    ["\r\n  'card'\r\n", 'card', 'card'],
    ["&#32;&#32;'card'", 'card', 'card'],
    ["  ( 'card' )  ", 'card', 'card'],
    ["'card&#32;surface'", 'card surface', 'card&#32;surface'],
    [String.raw`'c\u0061rd'`, 'card', String.raw`c\u0061rd`],
    [String.raw`'card\nsurface'`, 'card\nsurface', String.raw`card\nsurface`],
    [String.raw`'card\tsurface'`, 'card\tsurface', String.raw`card\tsurface`],
    [String.raw`'card\'surface'`, "card'surface", String.raw`card\'surface`],
    [String.raw`'card\\surface'`, 'card\\surface', String.raw`card\\surface`],
    [String.raw`'card\q'`, 'cardq', String.raw`card\q`],
    ["'🎨card'", '🎨card', '🎨card'],
  ])('maps literal %j', (expression, value, authored) => {
    const { document, literalSource } = requiredLiteral(expression)

    expect(literalSource.value).toBe(value)

    const location = literalSource.location(0, value.length)

    expect(location.uri).toBe(document.uri)
    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      authored,
    )
  })

  it('excludes quote delimiters from the location', () => {
    const { document, literalSource } = requiredLiteral("'card'")

    expect(literalSource.location(0, 4)).toEqual({
      uri: document.uri,
      range: {
        start: { offset: 17, line: 0, column: 17 },
        end: { offset: 21, line: 0, column: 21 },
      },
    })
  })

  it('maps nested array literals independently', () => {
    const { document, literals, valueSource } = external("  [ 'card', 'surface' ]  ")

    expect(literals).toHaveLength(2)

    const sources = literals.map((literal) => createStringLiteralSource(literal, valueSource))

    expect(sources.map((source) => source?.value)).toEqual(['card', 'surface'])

    for (const source of sources) {
      if (!source) {
        throw new Error('Expected mapped array literal')
      }

      const location = source.location(0, source.value.length)

      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        source.value,
      )
    }
  })

  it('maps individual escaped characters', () => {
    const { document, literalSource } = requiredLiteral(String.raw`'c\u0061rd'`)

    const location = literalSource.location(1, 2)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      String.raw`\u0061`,
    )
  })

  it('maps tokens following an HTML entity', () => {
    const { document, literalSource } = requiredLiteral("'card&#32;surface'")

    const location = literalSource.location(5, 12)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      'surface',
    )
  })

  it.each(["''", '&quot;&quot;'])('supports empty literal %j', (expression) => {
    const { literalSource } = requiredLiteral(expression)

    expect(literalSource.value).toBe('')

    const location = literalSource.location(0, 0)

    expect(location.range.start).toEqual(location.range.end)
  })

  it('anchors empty ranges before escaped characters', () => {
    const { document, literalSource } = requiredLiteral(String.raw`'c\u0061rd'`)

    const location = literalSource.location(1, 1)
    const offset = document.content.indexOf(String.raw`\u0061`)

    expect(location.range.start.offset).toBe(offset)
    expect(location.range.end.offset).toBe(offset)
  })

  it('anchors EOF before the closing delimiter', () => {
    const { document, literalSource } = requiredLiteral(String.raw`'c\u0061rd'`)

    const location = literalSource.location(4, 4)
    const offset = document.content.lastIndexOf("'")

    expect(location.range.start.offset).toBe(offset)
    expect(location.range.end.offset).toBe(offset)
  })

  it.each([String.raw`'c\x61rd'`, String.raw`'card\0surface'`])(
    'rejects incompatible escape semantics %j',
    (expression) => {
      const { literals, valueSource } = external(expression)
      const literal = literals[0]

      if (!literal) {
        throw new Error('Expected Angular literal')
      }

      expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
    },
  )

  it.each(['true', 'false', '42', 'null', 'undefined'])(
    'rejects non-string literal %s',
    (expression) => {
      const { literals, valueSource } = external(expression)
      const literal = literals[0]

      if (!literal) {
        throw new Error('Expected Angular literal')
      }

      expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
    },
  )

  it.each(["'card'", String.raw`'c\u0061rd'`])(
    'rejects invalid decoded ranges for %j',
    (expression) => {
      const { literalSource } = requiredLiteral(expression)

      const ranges = [
        [-1, 0],
        [0, 5],
        [3, 2],
        [0.5, 2],
        [0, 2.5],
        [Number.NaN, 2],
        [0, Number.POSITIVE_INFINITY],
      ] as const

      for (const [start, end] of ranges) {
        expect(() => literalSource.location(start, end)).toThrow(RangeError)
      }
    },
  )
})

describe('createMapPropertySource', () => {
  it.each([
    ['{ active: true }', 'active', 'active'],
    ["{ 'card': true }", 'card', 'card'],
    ['{ &quot;card&quot;: true }', 'card', 'card'],
    ["  { 'card surface': enabled }  ", 'card surface', 'card surface'],
    ["{ 'card&#32;surface': true }", 'card surface', 'card&#32;surface'],
    [String.raw`{ 'c\u0061rd': true }`, 'card', String.raw`c\u0061rd`],
    ["{ '': true }", '', ''],
  ])('maps property in %j', (expression, value, authored) => {
    const { document, properties, valueSource } = external(expression)
    const property = properties[0]

    if (!property) {
      throw new Error('Expected Angular map property')
    }

    const propertySource = createMapPropertySource(property, valueSource)

    if (!propertySource) {
      throw new Error('Expected mapped Angular map property')
    }

    expect(propertySource.value).toBe(value)

    const location = propertySource.location(0, value.length)

    expect(location.uri).toBe(document.uri)
    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      authored,
    )
  })

  it('rejects incompatible quoted property escapes', () => {
    const { properties, valueSource } = external(String.raw`{ 'c\x61rd': true }`)

    const property = properties[0]

    if (!property) {
      throw new Error('Expected Angular map property')
    }

    expect(createMapPropertySource(property, valueSource)).toBeUndefined()
  })
})

describe('expression mapping composition', () => {
  it('composes TypeScript escapes, HTML entities and expression escapes', () => {
    const { document, literals, valueSource } = inline(
      String.raw`'<div [ngClass]="&quot;c\\u0061rd&#32;sur\u0066ace&quot;"></div>'`,
    )

    const literal = literals[0]

    if (!literal) {
      throw new Error('Expected Angular literal')
    }

    const literalSource = createStringLiteralSource(literal, valueSource)

    if (!literalSource) {
      throw new Error('Expected mapped Angular literal')
    }

    expect(literalSource.value).toBe('card surface')

    const cases = [
      [0, 4, String.raw`c\\u0061rd`],
      [1, 2, String.raw`\\u0061`],
      [4, 5, '&#32;'],
      [5, 12, String.raw`sur\u0066ace`],
      [8, 9, String.raw`\u0066`],
      [0, 12, String.raw`c\\u0061rd&#32;sur\u0066ace`],
    ] as const

    for (const [start, end, authored] of cases) {
      const location = literalSource.location(start, end)

      expect(location.uri).toBe(document.uri)
      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        authored,
      )
    }
  })
})

describe('expression source correlation validation', () => {
  it('rejects a literal span outside the supplied attribute value', () => {
    const { literals } = external("'surface'")
    const { valueSource } = external("'card'")
    const literal = literals[0]

    if (!literal) {
      throw new Error('Expected Angular literal')
    }

    expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('rejects a quoted literal span without sufficient content', () => {
    const { literals } = external("''")
    const literal = literals[0]

    if (!literal) {
      throw new Error('Expected Angular literal')
    }

    const { valueSource } = external('42')

    expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('rejects a literal correlated with unquoted content', () => {
    const { literals } = external("'card'")
    const { valueSource } = external('active')
    const literal = literals[0]

    if (!literal) {
      throw new Error('Expected Angular literal')
    }

    expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('rejects inconsistent quote delimiters', () => {
    const { literals } = external("'card'")
    const { valueSource } = external("'cards'")
    const literal = literals[0]

    if (!literal) {
      throw new Error('Expected Angular literal')
    }

    expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('rejects an unquoted property correlated with a different name', () => {
    const { properties } = external('{ active: true }')
    const { valueSource } = external('{ hidden: true }')
    const property = properties[0]

    if (!property) {
      throw new Error('Expected Angular map property')
    }

    expect(createMapPropertySource(property, valueSource)).toBeUndefined()
  })
})

function requiredTemplateLiteral(expression: string) {
  const result = external(expression)
  const literal = result.templateLiterals[0]

  if (!literal) {
    throw new Error('Expected Angular template literal')
  }

  const literalSource = createTemplateLiteralSource(literal, result.valueSource)

  if (!literalSource) {
    throw new Error('Expected mapped Angular template literal')
  }

  return { ...result, literalSource }
}

describe('createTemplateLiteralSource', () => {
  it.each([
    ['`card`', 'card', 'card'],
    ['`card surface`', 'card surface', 'card surface'],
    ['``', '', ''],
    ['` `', ' ', ' '],
    ['  `card`  ', 'card', 'card'],
    ['(`card`)', 'card', 'card'],
    ['((`card`))', 'card', 'card'],
    ['`card\nsurface`', 'card\nsurface', 'card\nsurface'],
    ['`card &amp; surface`', 'card & surface', 'card &amp; surface'],
    ['`card&#32;surface`', 'card surface', 'card&#32;surface'],
    ['`c\\u0061rd`', 'card', 'c\\u0061rd'],
    ['`card\\nsurface`', 'card\nsurface', 'card\\nsurface'],
    ['`card\\tsurface`', 'card\tsurface', 'card\\tsurface'],
    ['`🎨 日本語`', '🎨 日本語', '🎨 日本語'],
  ])('maps template literal %j', (expression, value, authored) => {
    const { document, literalSource } = requiredTemplateLiteral(expression)

    expect(literalSource.value).toBe(value)

    const location = literalSource.location(0, value.length)

    expect(location.uri).toBe(document.uri)
    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      authored,
    )
  })

  it('excludes backtick delimiters from the location', () => {
    const { document, literalSource } = requiredTemplateLiteral('`card`')
    const offset = document.content.indexOf('card')

    expect(literalSource.location(0, 4)).toEqual({
      uri: document.uri,
      range: {
        start: { offset, line: 0, column: offset },
        end: { offset: offset + 4, line: 0, column: offset + 4 },
      },
    })
  })

  it('maps individual escaped characters', () => {
    const { document, literalSource } = requiredTemplateLiteral('`c\\u0061rd`')
    const location = literalSource.location(1, 2)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      String.raw`\u0061`,
    )
  })

  it('maps tokens following an HTML entity', () => {
    const { document, literalSource } = requiredTemplateLiteral('`card&#32;surface`')
    const location = literalSource.location(5, 12)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      'surface',
    )
  })

  it('anchors an empty literal between its delimiters', () => {
    const { document, literalSource } = requiredTemplateLiteral('``')
    const location = literalSource.location(0, 0)
    const offset = document.content.indexOf('``') + 1

    expect(location.range.start.offset).toBe(offset)
    expect(location.range.end.offset).toBe(offset)
  })

  it('anchors empty ranges before escaped characters', () => {
    const { document, literalSource } = requiredTemplateLiteral('`c\\u0061rd`')
    const location = literalSource.location(1, 1)
    const offset = document.content.indexOf(String.raw`\u0061`)

    expect(location.range.start.offset).toBe(offset)
    expect(location.range.end.offset).toBe(offset)
  })

  it('anchors EOF before the closing backtick', () => {
    const { document, literalSource } = requiredTemplateLiteral('`c\\u0061rd`')
    const location = literalSource.location(4, 4)
    const offset = document.content.lastIndexOf('`')

    expect(location.range.start.offset).toBe(offset)
    expect(location.range.end.offset).toBe(offset)
  })

  it.each([
    '`card-${variant}`',
    '`${primary}`',
    '`${primary} ${secondary}`',
    '`card-${variant}-surface`',
    "`${'card'}`",
  ])('rejects substitutions in %j', (expression) => {
    const { templateLiterals, valueSource } = external(expression)
    const literal = templateLiterals[0]

    if (!literal) {
      throw new Error('Expected Angular template literal')
    }

    expect(createTemplateLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it.each(["'card'", '&quot;card&quot;', 'active'])(
    'rejects incompatible delimiters in %j',
    (expression) => {
      const { templateLiterals } = external('`card`')
      const { valueSource } = external(expression)
      const literal = templateLiterals[0]

      if (!literal) {
        throw new Error('Expected Angular template literal')
      }

      expect(createTemplateLiteralSource(literal, valueSource)).toBeUndefined()
    },
  )

  it('rejects a mismatched closing delimiter', () => {
    const { templateLiterals } = external('`card`')
    const { valueSource } = external('`cards`')
    const literal = templateLiterals[0]

    if (!literal) {
      throw new Error('Expected Angular template literal')
    }

    expect(createTemplateLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('rejects a span outside the supplied attribute value', () => {
    const { templateLiterals } = external('`surface`')
    const { valueSource } = external('`card`')
    const literal = templateLiterals[0]

    if (!literal) {
      throw new Error('Expected Angular template literal')
    }

    expect(createTemplateLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('rejects a different literal value', () => {
    const { templateLiterals } = external('`card`')
    const { valueSource } = external('`wide`')
    const literal = templateLiterals[0]

    if (!literal) {
      throw new Error('Expected Angular template literal')
    }

    expect(createTemplateLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('does not accept backticks as ordinary string delimiters', () => {
    const { literals } = external("'card'")
    const { valueSource } = external('`card`')
    const literal = literals[0]

    if (!literal) {
      throw new Error('Expected Angular string literal')
    }

    expect(createStringLiteralSource(literal, valueSource)).toBeUndefined()
  })

  it('composes TypeScript escapes, HTML entities and template literal escapes', () => {
    const { document, templateLiterals, valueSource } = inline(
      String.raw`'<div [ngClass]="&#96;c\\u0061rd&#32;sur\u0066ace&#96;"></div>'`,
    )

    const literal = templateLiterals[0]

    if (!literal) {
      throw new Error('Expected Angular template literal')
    }

    const literalSource = createTemplateLiteralSource(literal, valueSource)

    if (!literalSource) {
      throw new Error('Expected mapped Angular template literal')
    }

    expect(literalSource.value).toBe('card surface')

    const cases = [
      [0, 4, String.raw`c\\u0061rd`],
      [1, 2, String.raw`\\u0061`],
      [4, 5, '&#32;'],
      [5, 12, String.raw`sur\u0066ace`],
      [8, 9, String.raw`\u0066`],
      [0, 12, String.raw`c\\u0061rd&#32;sur\u0066ace`],
    ] as const

    for (const [start, end, authored] of cases) {
      const location = literalSource.location(start, end)

      expect(location.uri).toBe(document.uri)
      expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        authored,
      )
    }
  })
})
