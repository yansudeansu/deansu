import { orderObjectProperties } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { applyClassContributions, type ClassContribution } from './class-contribution.js'
import { classifyExpressionValue } from './expression-value.js'
import { unwrapExpression } from './expression.js'
import type { SvelteTemplateElement } from './template.js'

const nonCssWhitespace = /[\v\u00a0\ufeff]/u

function isEstablishedPrimitive(expression: AST.ExpressionTag['expression'], depth = 0): boolean {
  if (depth >= 64) {
    return false
  }

  const unwrapped = unwrapExpression(expression)

  if (unwrapped) {
    return isEstablishedPrimitive(unwrapped, depth + 1)
  }

  switch (expression.type) {
    case 'Literal':
      return (
        expression.value === null ||
        typeof expression.value === 'string' ||
        typeof expression.value === 'number' ||
        typeof expression.value === 'boolean' ||
        typeof expression.value === 'bigint'
      )
    case 'TemplateLiteral':
    case 'BinaryExpression':
    case 'UnaryExpression':
    case 'UpdateExpression':
      return true
    default:
      return false
  }
}

function analyzeDirective(directive: AST.ClassDirective): ClassContribution {
  const value = classifyExpressionValue(directive.expression)

  if (value === 'truthy') {
    return {
      kind: 'enable',
      names: [directive.name],
    }
  }

  if (nonCssWhitespace.test(directive.name)) {
    return { kind: 'unknown' }
  }

  return {
    kind: value === 'unknown' ? 'uncertain' : 'disable',
    names: [directive.name],
  }
}

export function applyClassDirectiveEvidence(
  element: SvelteTemplateElement,
  initial: MarkupClassEvidence,
): MarkupClassEvidence {
  const directives = element.attributes.filter(
    (attribute): attribute is AST.ClassDirective => attribute.type === 'ClassDirective',
  )

  if (directives.length === 0) {
    return initial
  }

  const contributions: ClassContribution[] = []
  let hasUncertainPrototype = false

  for (const directive of orderObjectProperties(directives)) {
    const name: string = directive.name

    if (name === '__proto__') {
      if (!isEstablishedPrimitive(directive.expression)) {
        hasUncertainPrototype = true
      }

      continue
    }

    contributions.push(analyzeDirective(directive))
  }

  if (hasUncertainPrototype) {
    contributions.push({ kind: 'unknown' })
  }

  return applyClassContributions(initial, contributions)
}
