import {
  Attribute,
  Binary,
  Conditional,
  LiteralArray,
  ParenthesizedExpression,
} from '@angular/compiler'
import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createAttributeValueSource } from '../src/attribute-value-mapping.js'
import { collectAuthoredElements } from '../src/authored-traversal.js'
import { correlateBinding } from '../src/binding-correlation.js'
import { createBindingIndex } from '../src/binding-index.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
  type AngularTemplateSource,
} from '../src/template-source-mapping.js'
import {
  createUnresolvedClassReference,
  createUnresolvedExpressionReference,
} from '../src/unresolved-class.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function readLocation(document: SourceDocument, location: SourceLocation): string {
  expect(location.uri).toBe(document.uri)

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

function discover(source: AngularTemplateSource): Attribute {
  const parsed = parseAngularTemplate(source)
  const authored = requireValue(parsed.authored)
  const elements = collectAuthoredElements(authored.rootNodes)

  expect(elements).toHaveLength(1)

  const element = requireValue(elements[0]).element

  expect(element.attrs).toHaveLength(1)

  return requireValue(element.attrs[0])
}

function external(markup: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content: `<div ${markup}></div>`,
  }

  const source = createExternalTemplateSource(document)

  return {
    document,
    source,
    attribute: discover(source),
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

  const angularSource = createAngularSource(document)
  const components = discoverComponents(requireValue(parsed.ast), angularSource)

  expect(components).toHaveLength(1)

  const analysis = analyzeComponent(requireValue(components[0]), angularSource)

  expect(analysis.diagnostics).toEqual([])

  const source = createInlineTemplateSource(document, requireValue(analysis.inlineTemplate))

  return {
    document,
    source,
    attribute: discover(source),
    component: analysis.declaration.location,
  }
}

describe('createUnresolvedClassReference', () => {
  describe('authored expression preservation', () => {
    it.each([
      ['[class]="classes"', 'classes'],
      ['[ngClass]="getClasses()"', 'getClasses()'],
      ['[attr.class]="classes"', 'classes'],
      ['bind-class="classes"', 'classes'],
      ['bind-ngClass="classes"', 'classes'],
      ['[class]="enabled +"', 'enabled +'],
      ['[class]="  classes  "', '  classes  '],
      ['[class]=classes', 'classes'],
      ["[class]='classes'", 'classes'],
      ['class="{{ variant }}"', '{{ variant }}'],
      ['class="card {{ variant }}"', 'card {{ variant }}'],
      ['[class]="state.active"', 'state.active'],
      ['[class]="enabled\n  ? first : second"', 'enabled\n  ? first : second'],
    ])('preserves the expression in %j', (markup, expression) => {
      const result = external(markup)
      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toEqual({
        kind: 'unresolved',
        expression,
        location: result.source.location(
          result.document.content.indexOf(expression, 5),
          result.document.content.indexOf(expression, 5) + expression.length,
        ),
      })

      expect(readLocation(result.document, reference.location)).toBe(expression)
    })
  })

  describe('HTML entity preservation', () => {
    it.each([
      'enabled &amp;&amp; ready',
      'count &gt; 0',
      'count &lt; 10',
      'state&#46;active',
      '&#x1F3A8;',
      '&quot;card&quot;',
    ])('preserves authored entity spelling in %j', (expression) => {
      const result = external(`[class]="${expression}"`)
      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toEqual({
        kind: 'unresolved',
        expression,
        location: result.source.location(14, 14 + expression.length),
      })

      expect(readLocation(result.document, reference.location)).toBe(expression)
    })
  })

  describe('complete attribute fallback', () => {
    it.each([
      '[class]',
      '[class]=""',
      '[class]=" "',
      '[class]="\t\n "',
      '[class]="&#32;"',
      '[class.active]',
      '[class.active]=""',
      '[ngClass]',
      '[ngClass]=""',
      'bind-class',
      'bind-class=""',
    ])('preserves the complete attribute for %j', (markup) => {
      const result = external(markup)
      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toEqual({
        kind: 'unresolved',
        expression: markup,
        location: result.source.location(5, 5 + markup.length),
      })

      expect(readLocation(result.document, reference.location)).toBe(markup)
    })

    it('falls back when a nonempty value has no authored value span', () => {
      const result = external('[class]="classes"')
      const original = result.attribute

      const attribute = new Attribute(
        original.name,
        original.value,
        original.sourceSpan,
        original.keySpan,
        undefined,
        undefined,
        undefined,
      )

      expect(createUnresolvedClassReference(attribute, result.source)).toEqual({
        kind: 'unresolved',
        expression: '[class]="classes"',
        location: result.source.location(5, 22),
      })
    })
  })

  describe('explicit attribute preservation', () => {
    it.each([
      '[class.active]="enabled +"',
      '[class.active]="enabled"',
      '[class.active]=""',
      '[class.active]',
      'bind-class.active="enabled"',
      '[class.]="enabled"',
      '[class.foo bar]="enabled"',
      '[class.active]="enabled &amp;&amp; ready"',
    ])('preserves the binding target in %j', (markup) => {
      const result = external(markup)
      const reference = createUnresolvedClassReference(
        result.attribute,
        result.source,
        undefined,
        true,
      )

      expect(reference).toEqual({
        kind: 'unresolved',
        expression: markup,
        location: result.source.location(5, 5 + markup.length),
      })

      expect(readLocation(result.document, reference.location)).toBe(markup)
    })
  })

  describe('component ownership', () => {
    it('preserves the referencing component for an external template', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)
      const result = external('[class]="classes"')

      expect(createUnresolvedClassReference(result.attribute, result.source, component)).toEqual({
        kind: 'unresolved',
        expression: 'classes',
        location: result.source.location(14, 21),
        component,
      })
    })

    it('omits component ownership when unavailable', () => {
      const result = external('[class]="classes"')

      expect(createUnresolvedClassReference(result.attribute, result.source)).not.toHaveProperty(
        'component',
      )
    })
  })

  describe('inline templates', () => {
    it('maps contiguous expressions to the TypeScript document', () => {
      const result = inline('`<div [class]="classes"></div>`')
      const reference = createUnresolvedClassReference(
        result.attribute,
        result.source,
        result.component,
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe('classes')
    })

    it('maps decoded TypeScript escapes to their original source ranges', () => {
      const result = inline(String.raw`'<div [class]="cl\u0061sses"></div>'`)
      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
      })

      expect(readLocation(result.document, reference.location)).toBe(String.raw`cl\u0061sses`)
    })

    it('preserves HTML entities alongside decoded TypeScript escapes', () => {
      const result = inline(String.raw`'<div [class]="en\u0061bled &amp;&amp; ready"></div>'`)

      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'enabled &amp;&amp; ready',
      })

      expect(readLocation(result.document, reference.location)).toBe(
        String.raw`en\u0061bled &amp;&amp; ready`,
      )
    })

    it('maps expressions across removed line continuations', () => {
      const result = inline('\'<div [class]="cla\\' + '\n' + 'sses"></div>\'')
      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
      })

      expect(readLocation(result.document, reference.location)).toBe('cla\\' + '\n' + 'sses')
    })

    it('maps complete attributes containing escaped binding names', () => {
      const result = inline(String.raw`'<div [class.c\u0061rd]="enabled +"></div>'`)

      const reference = createUnresolvedClassReference(
        result.attribute,
        result.source,
        result.component,
        true,
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: '[class.card]="enabled +"',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe(
        String.raw`[class.c\u0061rd]="enabled +"`,
      )
    })

    it('maps empty attribute fallbacks to the TypeScript document', () => {
      const result = inline('`<div [class.active]=""></div>`')
      const reference = createUnresolvedClassReference(result.attribute, result.source)

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: '[class.active]=""',
      })

      expect(readLocation(result.document, reference.location)).toBe('[class.active]=""')
    })
  })
})

function resolveExpression(result: {
  readonly attribute: Attribute
  readonly source: AngularTemplateSource
}) {
  const parsed = parseAngularTemplate(result.source)
  const transformed = requireValue(parsed.transformed)

  expect(transformed.errors ?? []).toEqual([])

  const correlation = correlateBinding(result.attribute, createBindingIndex(transformed.nodes))

  if (correlation.status !== 'resolved') {
    throw new Error('Expected resolved Angular binding')
  }

  return {
    expression: correlation.expression.ast,
    valueSource: requireValue(createAttributeValueSource(result.attribute, result.source)),
  }
}

describe('createUnresolvedExpressionReference', () => {
  describe('complete expressions', () => {
    it.each([
      ['classes', 'classes'],
      ['  classes  ', 'classes'],
      ['getClasses()', 'getClasses()'],
      ['state.active', 'state.active'],
      ['state?.active', 'state?.active'],
      ['classes | transform', 'classes | transform'],
      ["'card-' + variant", "'card-' + variant"],
      ['`card-${variant}`', '`card-${variant}`'],
      ['enabled &amp;&amp; ready', 'enabled &amp;&amp; ready'],
      ['count &gt; 0', 'count &gt; 0'],
      ['state&#46;active', 'state&#46;active'],
      ['lookup(&quot;card&quot;)', 'lookup(&quot;card&quot;)'],
      ["lookup('🎨')", "lookup('🎨')"],
      ['lookup(\n  variant\n)', 'lookup(\n  variant\n)'],
    ])('preserves the expression in %j', (value, authored) => {
      const result = external(`[class]="${value}"`)
      const { expression, valueSource } = resolveExpression(result)
      const reference = requireValue(createUnresolvedExpressionReference(expression, valueSource))

      const start = result.document.content.indexOf(authored, 14)

      expect(reference).toEqual({
        kind: 'unresolved',
        expression: authored,
        location: result.source.location(start, start + authored.length),
      })

      expect(readLocation(result.document, reference.location)).toBe(authored)
    })
  })

  describe('nested expressions', () => {
    it.each([
      ["['card', dynamicClass]", 'dynamicClass'],
      ["['card', getClasses()]", 'getClasses()'],
      ["['card', state&#46;active]", 'state&#46;active'],
      ["['card', lookup(&quot;surface&quot;)]", 'lookup(&quot;surface&quot;)'],
    ])('maps an array entry independently in %j', (value, authored) => {
      const result = external(`[ngClass]="${value}"`)
      const { expression, valueSource } = resolveExpression(result)

      if (!(expression instanceof LiteralArray)) {
        throw new Error('Expected Angular array expression')
      }

      const reference = requireValue(
        createUnresolvedExpressionReference(requireValue(expression.expressions[1]), valueSource),
      )

      const start = result.document.content.indexOf(authored, 16)

      expect(reference).toEqual({
        kind: 'unresolved',
        expression: authored,
        location: result.source.location(start, start + authored.length),
      })

      expect(readLocation(result.document, reference.location)).toBe(authored)
    })

    it('maps a conditional branch independently', () => {
      const result = external(`[class]="enabled ? 'card' : fallback"`)
      const { expression, valueSource } = resolveExpression(result)

      if (!(expression instanceof Conditional)) {
        throw new Error('Expected Angular conditional expression')
      }

      const reference = requireValue(
        createUnresolvedExpressionReference(expression.falseExp, valueSource),
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'fallback',
      })

      expect(readLocation(result.document, reference.location)).toBe('fallback')
    })

    it('maps the left operand of a logical expression', () => {
      const result = external(`[class]="state&#46;active &amp;&amp; 'card'"`)
      const { expression, valueSource } = resolveExpression(result)

      if (!(expression instanceof Binary)) {
        throw new Error('Expected Angular binary expression')
      }

      const reference = requireValue(
        createUnresolvedExpressionReference(expression.left, valueSource),
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'state&#46;active',
      })

      expect(readLocation(result.document, reference.location)).toBe('state&#46;active')
    })

    it('maps an expression inside parentheses independently', () => {
      const result = external('[class]="( classes )"')
      const { expression, valueSource } = resolveExpression(result)

      if (!(expression instanceof ParenthesizedExpression)) {
        throw new Error('Expected Angular parenthesized expression')
      }

      const reference = requireValue(
        createUnresolvedExpressionReference(expression.expression, valueSource),
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
      })

      expect(readLocation(result.document, reference.location)).toBe('classes')
    })

    it('distinguishes repeated expressions by their source locations', () => {
      const result = external('[ngClass]="[classes, classes]"')
      const { expression, valueSource } = resolveExpression(result)

      if (!(expression instanceof LiteralArray)) {
        throw new Error('Expected Angular array expression')
      }

      const references = expression.expressions.map((entry) =>
        requireValue(createUnresolvedExpressionReference(entry, valueSource)),
      )

      expect(references).toEqual([
        {
          kind: 'unresolved',
          expression: 'classes',
          location: result.source.location(17, 24),
        },
        {
          kind: 'unresolved',
          expression: 'classes',
          location: result.source.location(26, 33),
        },
      ])
    })
  })

  describe('component ownership', () => {
    it('preserves external template component ownership', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)

      const result = external('[class]="classes"')
      const { expression, valueSource } = resolveExpression(result)

      expect(createUnresolvedExpressionReference(expression, valueSource, component)).toEqual({
        kind: 'unresolved',
        expression: 'classes',
        location: result.source.location(14, 21),
        component,
      })
    })

    it('omits unavailable component ownership', () => {
      const result = external('[class]="classes"')
      const { expression, valueSource } = resolveExpression(result)

      const reference = requireValue(createUnresolvedExpressionReference(expression, valueSource))

      expect(reference).not.toHaveProperty('component')
    })
  })

  describe('inline templates', () => {
    it('maps contiguous expressions with component ownership', () => {
      const result = inline('`<div [class]="classes"></div>`')
      const { expression, valueSource } = resolveExpression(result)

      const reference = requireValue(
        createUnresolvedExpressionReference(expression, valueSource, result.component),
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe('classes')
    })

    it('maps decoded TypeScript escapes', () => {
      const result = inline(String.raw`'<div [class]="cl\u0061sses"></div>'`)
      const { expression, valueSource } = resolveExpression(result)

      const reference = requireValue(createUnresolvedExpressionReference(expression, valueSource))

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
      })

      expect(readLocation(result.document, reference.location)).toBe(String.raw`cl\u0061sses`)
    })

    it('composes TypeScript escapes and HTML entity mappings', () => {
      const result = inline(
        String.raw`'<div [class]="st\u0061te&#46;active &amp;&amp; ready"></div>'`,
      )

      const { expression, valueSource } = resolveExpression(result)

      if (!(expression instanceof Binary)) {
        throw new Error('Expected Angular binary expression')
      }

      const reference = requireValue(
        createUnresolvedExpressionReference(expression.left, valueSource, result.component),
      )

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'state&#46;active',
        component: result.component,
      })

      expect(readLocation(result.document, reference.location)).toBe(
        String.raw`st\u0061te&#46;active`,
      )
    })

    it('maps expressions across removed line continuations', () => {
      const result = inline('\'<div [class]="cla\\' + '\n' + 'sses"></div>\'')
      const { expression, valueSource } = resolveExpression(result)

      const reference = requireValue(createUnresolvedExpressionReference(expression, valueSource))

      expect(reference).toMatchObject({
        kind: 'unresolved',
        expression: 'classes',
      })

      expect(readLocation(result.document, reference.location)).toBe('cla\\' + '\n' + 'sses')
    })
  })

  describe('invalid expression spans', () => {
    it.each([
      [-1, 3],
      [0, 8],
      [3, 2],
      [0, 0],
      [3, 3],
      [7, 7],
      [0.5, 3],
      [0, 3.5],
      [Number.NaN, 3],
      [0, Number.NaN],
      [Number.NEGATIVE_INFINITY, 3],
      [0, Number.POSITIVE_INFINITY],
    ])('rejects the span [%s, %s]', (start, end) => {
      const result = external('[class]="classes"')
      const { expression, valueSource } = resolveExpression(result)

      Object.assign(expression.span, { start, end })

      expect(createUnresolvedExpressionReference(expression, valueSource)).toBeUndefined()
    })

    it('rejects an empty parsed expression', () => {
      const result = external('[class]=""')
      const { expression, valueSource } = resolveExpression(result)

      expect(createUnresolvedExpressionReference(expression, valueSource)).toBeUndefined()
    })
  })
})
