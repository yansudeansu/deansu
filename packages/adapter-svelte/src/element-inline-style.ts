import {
  createAttributeInlineStyleContent,
  createJavaScriptInlineStyleContent,
} from '@deansu/adapter-utils'
import type {
  InlineStyleDeclarationInput,
  InlineStyleFinding,
  InlineStyleProperty,
  MarkupAttribute,
  SourceLocation,
  UnresolvedInlineStyle,
} from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { readAstRange } from './ast-location.js'
import { unwrapExpression } from './expression.js'
import { collectObjectProperties, resolveObjectLiteral } from './object-properties.js'
import type { SvelteSource } from './source.js'
import type { SvelteTemplateElement } from './template.js'

type Expression = AST.ExpressionTag['expression']
type Evidence = Pick<InlineStyleFinding, 'entries' | 'content' | 'declarationInputs'>

function literalValue(node: Expression): string | number | boolean | null | undefined {
  const value = unwrapExpression(node) ?? node

  if (value.type === 'Literal') {
    const primitive: unknown = value.value

    if (
      primitive === null ||
      typeof primitive === 'string' ||
      typeof primitive === 'boolean' ||
      typeof primitive === 'number'
    ) {
      return primitive
    }
  }

  if (
    value.type === 'TemplateLiteral' &&
    value.expressions.length === 0 &&
    value.quasis.length === 1
  ) {
    return value.quasis[0]?.value.cooked ?? undefined
  }

  if (
    value.type === 'UnaryExpression' &&
    (value.operator === '+' || value.operator === '-') &&
    value.argument.type === 'Literal' &&
    typeof value.argument.value === 'number'
  ) {
    return value.operator === '-' ? -value.argument.value : value.argument.value
  }

  return undefined
}

function singleExpression(
  value: AST.Attribute['value'] | AST.StyleDirective['value'],
): Expression | undefined {
  if (value === true) {
    return undefined
  }

  if (!Array.isArray(value)) {
    return value.expression
  }

  return value.length === 1 && value[0]?.type === 'ExpressionTag' ? value[0].expression : undefined
}

function interpretStyleAttribute(
  attribute: AST.Attribute,
  normalized: MarkupAttribute | undefined,
  source: SvelteSource,
  fallback: UnresolvedInlineStyle,
  native: boolean,
  isolated: boolean,
): Evidence {
  if (!native) {
    return { entries: [fallback] }
  }

  if (normalized !== undefined) {
    if (normalized.valueLocation === undefined) {
      return {
        entries: isolated && normalized.value === '' ? [] : [fallback],
      }
    }

    const { start, end } = normalized.valueLocation.range
    const relativeStart = start.offset - source.component.range.start.offset
    const bom = source.location(0, 0).range.start.offset
    const content = createAttributeInlineStyleContent(
      source.read(relativeStart - bom, end.offset - bom),
      normalized.value,
      normalized.valueLocation,
    )

    return {
      entries: content !== undefined && isolated ? [] : [fallback],
      ...(content === undefined ? {} : { content }),
    }
  }

  const expression = singleExpression(attribute.value)

  if (expression === undefined) {
    return { entries: [fallback] }
  }

  const node = unwrapExpression(expression) ?? expression
  const range = readAstRange(node)
  const value = literalValue(node)

  if (
    range === undefined ||
    typeof value !== 'string' ||
    (node.type !== 'Literal' && node.type !== 'TemplateLiteral')
  ) {
    return { entries: [fallback] }
  }

  const start = range.start + 1
  const raw = source.read(start, range.end - 1)

  const content = createJavaScriptInlineStyleContent(
    raw,
    value,
    node.type === 'TemplateLiteral' ? 'template' : 'string',
    (from, to) => source.location(start + from, start + to),
  )

  return {
    entries: content !== undefined && isolated ? [] : [fallback],
    ...(content === undefined ? {} : { content }),
  }
}

function interpretDirective(
  directive: AST.StyleDirective,
  source: SvelteSource,
  fallback: UnresolvedInlineStyle,
  native: boolean,
  isolated: boolean,
): Evidence {
  const property = directive.name
  const nameStart = directive.start + 'style:'.length

  const propertyLocation = source.location(nameStart, nameStart + property.length)

  const expression = singleExpression(directive.value)
  const range = expression === undefined ? undefined : readAstRange(expression)

  let primitive: string | number | boolean | null | undefined
  let valueLocation: SourceLocation | undefined

  if (expression !== undefined && range !== undefined) {
    primitive = literalValue(expression)
    valueLocation = source.location(range.start, range.end)
  } else if (Array.isArray(directive.value)) {
    const first = directive.value[0]
    const last = directive.value.at(-1)

    if (first && last && directive.value.every((node) => node.type === 'Text')) {
      primitive = directive.value.map((node) => node.data).join('')
      valueLocation = source.location(first.start, last.end)
    }
  }

  const base = {
    property,
    propertyLocation,
    location: fallback.location,
    valueLocation: valueLocation ?? fallback.location,
  }

  const entry: InlineStyleProperty =
    primitive === undefined
      ? {
          ...base,
          kind: 'unresolved',
          expression: fallback.expression,
        }
      : { ...base, kind: 'static', value: primitive }

  const declarations: InlineStyleDeclarationInput[] = []

  const validProperty = /^(?:--[a-zA-Z0-9_-]+|-?[a-z][a-z0-9-]*)$/.test(property)

  const important = directive.modifiers.length === 1 && directive.modifiers[0] === 'important'

  if (
    native &&
    validProperty &&
    (directive.modifiers.length === 0 || important) &&
    (typeof primitive === 'string' || (typeof primitive === 'number' && Number.isFinite(primitive)))
  ) {
    const serialized = String(primitive)
    const value = property.startsWith('--') ? serialized : serialized.trim()

    if (value.length > 0 && !/[;{}!]/.test(value)) {
      declarations.push({
        ...base,
        value,
        ...(important ? { important } : {}),
      })
    }
  }

  return {
    entries: [entry],
    declarationInputs: {
      languageId: 'css',
      declarations,
      complete: isolated && declarations.length === 1,
    },
  }
}

export function extractElementInlineStyles(
  element: SvelteTemplateElement,
  attributes: readonly MarkupAttribute[],
  source: SvelteSource,
  native: boolean,
): readonly InlineStyleFinding[] {
  const findings: InlineStyleFinding[] = []

  const relevant = element.attributes.filter((attribute) => {
    if (attribute.type === 'StyleDirective') {
      return true
    }

    if (attribute.type === 'Attribute') {
      return attribute.name === 'style'
    }

    if (attribute.type === 'SpreadAttribute') {
      const object = resolveObjectLiteral(attribute.expression)

      if (object === undefined) {
        return true
      }

      const { properties, complete } = collectObjectProperties(object)

      return !complete || properties.some(({ name }) => name === 'style')
    }

    return false
  })

  const isolated = relevant.length === 1

  for (const attribute of relevant) {
    const location = source.location(attribute.start, attribute.end)

    const fallback: UnresolvedInlineStyle = {
      kind: 'unresolved',
      expression: source.read(attribute.start, attribute.end),
      location,
    }

    let evidence: Evidence

    if (attribute.type === 'StyleDirective') {
      evidence = interpretDirective(attribute, source, fallback, native, isolated)
    } else if (attribute.type === 'Attribute') {
      const normalized = attributes.find(
        (candidate) =>
          candidate.name === 'style' &&
          candidate.location?.range.start.offset === location.range.start.offset,
      )

      evidence = interpretStyleAttribute(attribute, normalized, source, fallback, native, isolated)
    } else {
      evidence = { entries: [fallback] }
    }

    findings.push({
      location,
      element: source.location(element.start, element.end),
      component: source.component,
      ...evidence,
    })
  }

  return findings
}
