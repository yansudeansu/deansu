import {
  Binary,
  Conditional,
  LiteralArray,
  LiteralMap,
  LiteralPrimitive,
  ParenthesizedExpression,
  type AST,
} from '@angular/compiler'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import { readCompleteStringComposition } from './class-composition.js'
import {
  createNgClassStringContribution,
  mergeAlternativeClassContributions,
  type ClassContribution,
} from './class-contribution.js'
import { classifyExpressionTruthiness, selectLogicalOperand } from './expression-truthiness.js'
import { convertInterceptedClassValue } from './intercepted-class-value.js'

const maxExpressionDepth = 64

function readObjectString(expression: LiteralMap): string | undefined {
  if (expression.keys.length !== expression.values.length) {
    return undefined
  }

  for (const key of expression.keys) {
    if (
      key.kind !== 'property' ||
      key.key === 'toString' ||
      key.key === 'valueOf' ||
      key.key === '__proto__'
    ) {
      return undefined
    }
  }

  return '[object Object]'
}

function readArrayString(
  expression: AST,
  source: AngularAttributeValueSource,
  depth: number,
): string | undefined {
  if (depth >= maxExpressionDepth) {
    return undefined
  }

  function visit(node: AST): string | undefined {
    return readArrayString(node, source, depth + 1)
  }

  if (expression instanceof ParenthesizedExpression) {
    return visit(expression.expression)
  }

  if (expression instanceof LiteralPrimitive) {
    const value: unknown = expression.value

    if (value == null) {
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

  if (expression instanceof LiteralMap) {
    return readObjectString(expression)
  }

  if (expression instanceof LiteralArray) {
    const values: string[] = []

    for (const entry of expression.expressions) {
      const value = visit(entry)

      if (value === undefined) {
        return undefined
      }

      values.push(value)
    }

    return values.join(',')
  }

  if (expression instanceof Conditional) {
    const truthiness = classifyExpressionTruthiness(expression.condition)

    if (truthiness !== 'unknown') {
      return visit(truthiness === 'truthy' ? expression.trueExp : expression.falseExp)
    }

    const consequent = visit(expression.trueExp)
    const alternate = visit(expression.falseExp)

    return consequent === alternate ? consequent : undefined
  }

  if (
    expression instanceof Binary &&
    (expression.operation === '&&' ||
      expression.operation === '||' ||
      expression.operation === '??')
  ) {
    const selected = selectLogicalOperand(expression, depth)

    if (selected !== 'unknown') {
      return visit(selected === 'right' ? expression.right : expression.left)
    }

    return undefined
  }

  return readCompleteStringComposition(expression, source, depth)
}

/**
 * Evaluates the initial class contribution of an intercepted class input.
 * This does not resolve subsequent NgClass updates or native class toggles.
 */
export function analyzeInterceptedClassExpression(
  expression: AST,
  source: AngularAttributeValueSource,
  staticPrefix: string | null,
  depth = 0,
): ClassContribution {
  function unknown(): ClassContribution {
    return {
      operations: new Map(),
      complete: false,
      rawKeys: {
        operations: new Map(),
        complete: false,
      },
    }
  }

  if (depth >= maxExpressionDepth) {
    return unknown()
  }

  function visit(node: AST): ClassContribution {
    return analyzeInterceptedClassExpression(node, source, staticPrefix, depth + 1)
  }

  if (expression instanceof ParenthesizedExpression) {
    return visit(expression.expression)
  }

  if (expression instanceof Conditional) {
    const truthiness = classifyExpressionTruthiness(expression.condition)

    if (truthiness === 'truthy') {
      return visit(expression.trueExp)
    }

    if (truthiness === 'falsy') {
      return visit(expression.falseExp)
    }

    return mergeAlternativeClassContributions([
      visit(expression.trueExp),
      visit(expression.falseExp),
    ])
  }

  if (
    expression instanceof Binary &&
    (expression.operation === '&&' ||
      expression.operation === '||' ||
      expression.operation === '??')
  ) {
    const selected = selectLogicalOperand(expression, depth)

    if (selected !== 'unknown') {
      return visit(selected === 'right' ? expression.right : expression.left)
    }

    return mergeAlternativeClassContributions([visit(expression.left), visit(expression.right)])
  }

  if (expression instanceof LiteralMap) {
    if (staticPrefix === null || staticPrefix.length === 0) {
      return unknown()
    }

    const value = readObjectString(expression)

    return value === undefined
      ? unknown()
      : createNgClassStringContribution(`${staticPrefix} ${value}`)
  }

  if (expression instanceof LiteralArray) {
    if (staticPrefix === null || staticPrefix.length === 0) {
      return unknown()
    }

    const value = readArrayString(expression, source, depth)

    return value === undefined
      ? unknown()
      : createNgClassStringContribution(`${staticPrefix} ${value}`)
  }

  if (expression instanceof LiteralPrimitive) {
    const value: unknown = expression.value

    if (
      value == null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint'
    ) {
      const converted = convertInterceptedClassValue(value, staticPrefix)

      return converted === undefined ? unknown() : createNgClassStringContribution(converted)
    }

    return unknown()
  }

  const value = readCompleteStringComposition(expression, source, depth)

  if (value === undefined) {
    return unknown()
  }

  const converted = convertInterceptedClassValue(value, staticPrefix)

  return converted === undefined ? unknown() : createNgClassStringContribution(converted)
}
