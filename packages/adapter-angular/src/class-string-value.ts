import {
  Binary,
  Conditional,
  LiteralPrimitive,
  ParenthesizedExpression,
  type AST,
} from '@angular/compiler'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import { readCompleteStringComposition } from './class-composition.js'

import { classifyExpressionTruthiness, selectLogicalOperand } from './expression-truthiness.js'

const maxExpressionDepth = 64
const maxStringAlternatives = 32
const maxAlternativeVisits = 1024

export function readInterpolationString(
  expression: AST,
  source: AngularAttributeValueSource,
  depth = 0,
): string | undefined {
  if (depth >= maxExpressionDepth) {
    return undefined
  }

  if (expression instanceof ParenthesizedExpression) {
    return readInterpolationString(expression.expression, source, depth + 1)
  }

  if (expression instanceof LiteralPrimitive) {
    const value = expression.value

    if (value === null || value === undefined) {
      return ''
    }

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint'
    ) {
      return String(value)
    }

    return undefined
  }

  return readCompleteStringComposition(expression, source, depth)
}

/**
 * Reads bounded, fully known interpolation string alternatives.
 * Undefined indicates insufficient evidence or an exceeded limit.
 */
export function readInterpolationStringAlternatives(
  expression: AST,
  source: AngularAttributeValueSource,
): readonly string[] | undefined {
  return readStringAlternatives(expression, source, 0, {
    remaining: maxAlternativeVisits,
  })
}

function readStringAlternatives(
  expression: AST,
  source: AngularAttributeValueSource,
  depth: number,
  budget: { remaining: number },
): readonly string[] | undefined {
  if (depth >= maxExpressionDepth || budget.remaining <= 0) {
    return undefined
  }

  budget.remaining -= 1

  function visit(node: AST): readonly string[] | undefined {
    return readStringAlternatives(node, source, depth + 1, budget)
  }

  function merge(left: AST, right: AST): readonly string[] | undefined {
    const leftValues = visit(left)
    const rightValues = visit(right)

    if (leftValues === undefined || rightValues === undefined) {
      return undefined
    }

    const values = [...new Set([...leftValues, ...rightValues])]

    return values.length <= maxStringAlternatives ? values : undefined
  }

  if (expression instanceof ParenthesizedExpression) {
    return visit(expression.expression)
  }

  if (expression instanceof Conditional) {
    const truthiness = classifyExpressionTruthiness(expression.condition)

    if (truthiness !== 'unknown') {
      return visit(truthiness === 'truthy' ? expression.trueExp : expression.falseExp)
    }

    return merge(expression.trueExp, expression.falseExp)
  }

  if (
    expression instanceof Binary &&
    (expression.operation === '&&' ||
      expression.operation === '||' ||
      expression.operation === '??')
  ) {
    const selected = selectLogicalOperand(expression, depth)

    if (selected !== 'unknown') {
      return visit(selected === 'left' ? expression.left : expression.right)
    }

    return merge(expression.left, expression.right)
  }

  const value = readInterpolationString(expression, source, depth)

  return value === undefined ? undefined : [value]
}
