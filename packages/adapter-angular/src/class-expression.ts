import {
  Binary,
  Conditional,
  LiteralArray,
  LiteralMap,
  LiteralPrimitive,
  ParenthesizedExpression,
  TemplateLiteral,
  type AST,
} from '@angular/compiler'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import { extractComposedClasses } from './class-composition.js'
import { extractClassTokens } from './class-token.js'
import {
  createMapPropertySource,
  createStringLiteralSource,
  createTemplateLiteralSource,
} from './expression-literal-mapping.js'
import { classifyExpressionTruthiness } from './expression-truthiness.js'
import { createUnresolvedExpressionReference } from './unresolved-class.js'

const maxExpressionDepth = 64

export function extractClassExpression(
  expression: AST,
  source: AngularAttributeValueSource,
  component?: SourceLocation,
  allowCollections = false,
): readonly ClassReference[] | undefined {
  function unresolved(node: AST): readonly ClassReference[] | undefined {
    const reference = createUnresolvedExpressionReference(node, source, component)

    return reference === undefined ? undefined : [reference]
  }

  function combine(
    left: readonly ClassReference[] | undefined,
    right: readonly ClassReference[] | undefined,
  ): readonly ClassReference[] | undefined {
    if (left === undefined || right === undefined) {
      return undefined
    }

    return [...left, ...right]
  }

  function visitArray(
    node: LiteralArray,
    kind: 'static' | 'possible',
    depth: number,
  ): readonly ClassReference[] | undefined {
    const references: ClassReference[] = []

    for (const entry of node.expressions) {
      const extracted = visit(entry, kind, depth + 1, false)

      if (extracted === undefined) {
        return undefined
      }

      references.push(...extracted)
    }

    return references
  }

  function visitMap(
    node: LiteralMap,
    kind: 'static' | 'possible',
  ): readonly ClassReference[] | undefined {
    if (node.keys.length !== node.values.length) {
      return unresolved(node)
    }

    const names = new Set<string>()

    for (const key of node.keys) {
      if (key.kind !== 'property' || names.has(key.key)) {
        return unresolved(node)
      }

      names.add(key.key)
    }

    const references: ClassReference[] = []

    for (const [index, key] of node.keys.entries()) {
      const value = node.values[index]

      if (key.kind !== 'property' || value === undefined) {
        return unresolved(node)
      }

      const literal = createMapPropertySource(key, source)

      if (literal === undefined) {
        return unresolved(node)
      }

      const truthiness = classifyExpressionTruthiness(value)

      if (truthiness === 'falsy') {
        continue
      }

      const certainty = kind === 'possible' || truthiness === 'unknown' ? 'possible' : 'static'

      references.push(...extractClassTokens(literal, certainty, component))
    }

    return references
  }

  function visit(
    node: AST,
    kind: 'static' | 'possible',
    depth: number,
    collections: boolean,
  ): readonly ClassReference[] | undefined {
    if (depth >= maxExpressionDepth) {
      return unresolved(node)
    }

    if (node instanceof LiteralPrimitive) {
      const literal = createStringLiteralSource(node, source)

      return literal === undefined ? unresolved(node) : extractClassTokens(literal, kind, component)
    }

    if (node instanceof TemplateLiteral) {
      const literal = createTemplateLiteralSource(node, source)

      return literal === undefined
        ? (extractComposedClasses(node, source, kind, component, depth) ?? unresolved(node))
        : extractClassTokens(literal, kind, component)
    }

    if (node instanceof ParenthesizedExpression) {
      return visit(node.expression, kind, depth + 1, collections)
    }

    if (node instanceof Conditional) {
      return combine(
        visit(node.trueExp, 'possible', depth + 1, collections),
        visit(node.falseExp, 'possible', depth + 1, collections),
      )
    }

    if (node instanceof Binary) {
      if (node.operation === '+') {
        return extractComposedClasses(node, source, kind, component, depth) ?? unresolved(node)
      }

      if (node.operation === '&&') {
        return combine(unresolved(node.left), visit(node.right, 'possible', depth + 1, collections))
      }

      if (node.operation === '||' || node.operation === '??') {
        return combine(
          visit(node.left, 'possible', depth + 1, collections),
          visit(node.right, 'possible', depth + 1, collections),
        )
      }
    }

    if (collections) {
      if (node instanceof LiteralArray) {
        return visitArray(node, kind, depth)
      }

      if (node instanceof LiteralMap) {
        return visitMap(node, kind)
      }
    }

    return unresolved(node)
  }

  return visit(expression, 'static', 0, allowCollections)
}
