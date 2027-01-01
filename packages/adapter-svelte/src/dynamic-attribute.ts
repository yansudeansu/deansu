import { classifyPrimitiveTruthiness } from '@deansu/adapter-utils'
import type { MarkupDynamicAttribute } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { readAstRange, readAttributeNameRange } from './ast-location.js'
import type { SvelteSource } from './source.js'
import type { SvelteTemplateElement } from './template.js'

function resolveExpressionRange(
  attribute: AST.Attribute,
): { start: number; end: number } | undefined {
  const value = attribute.value

  if (value === true) {
    return undefined
  }

  if (!Array.isArray(value)) {
    return readAstRange(value.expression)
  }

  if (!value.some((node) => node.type === 'ExpressionTag')) {
    return undefined
  }

  const first = value[0]
  const last = value.at(-1)

  if (!first || !last) {
    return undefined
  }

  if (value.length === 1 && first.type === 'ExpressionTag') {
    return readAstRange(first.expression)
  }

  return {
    start: first.start,
    end: last.end,
  }
}

export function normalizeDynamicAttributes(
  element: SvelteTemplateElement,
  source: SvelteSource,
): readonly MarkupDynamicAttribute[] {
  const attributes: MarkupDynamicAttribute[] = []

  for (const attribute of element.attributes) {
    if (attribute.type === 'SpreadAttribute') {
      const range = readAstRange(attribute.expression)

      if (!range) {
        continue
      }

      const { start, end } = range

      attributes.push({
        kind: 'spread',
        expression: source.read(start, end),
        location: source.location(attribute.start, attribute.end),
        expressionLocation: source.location(start, end),
      })

      continue
    }

    if (attribute.type === 'ClassDirective') {
      const range = readAstRange(attribute.expression)

      if (!range) {
        continue
      }

      const nameStart = attribute.start + 'class:'.length
      const nameEnd = nameStart + attribute.name.length

      attributes.push({
        kind: 'class-toggle',
        name: attribute.name,
        truthiness:
          attribute.expression.type === 'Literal'
            ? classifyPrimitiveTruthiness(attribute.expression.value)
            : 'unknown',
        expression: source.read(range.start, range.end),
        location: source.location(attribute.start, attribute.end),
        nameLocation: source.location(nameStart, nameEnd),
        expressionLocation: source.location(range.start, range.end),
      })

      continue
    }

    if (attribute.type !== 'Attribute') {
      continue
    }

    const range = resolveExpressionRange(attribute)

    if (!range) {
      continue
    }

    const nameRange = readAttributeNameRange(attribute)

    attributes.push({
      kind: 'expression',
      name: attribute.name,
      expression: source.read(range.start, range.end),
      location: source.location(attribute.start, attribute.end),
      nameLocation: source.location(nameRange.start, nameRange.end),
      expressionLocation: source.location(range.start, range.end),
    })
  }

  return attributes
}
