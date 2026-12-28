import { classifyPrimitiveTruthiness } from '@deansu/adapter-utils'
import type { ClassReference } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { readAstRange } from './ast-location.js'
import { extractComposedClasses } from './class-composition.js'
import { extractJavaScriptClasses } from './class-literal.js'
import type { ClassCertainty } from './class-literal.js'
import { unwrapExpression } from './expression.js'
import type { SvelteSource } from './source.js'

type Expression = AST.ExpressionTag['expression']

const maxExpressionDepth = 64

export function unresolvedClassExpression(
  node: unknown,
  source: SvelteSource,
): readonly ClassReference[] {
  const range = readAstRange(node)

  if (!range || range.end > source.content.length) {
    return []
  }

  return [
    {
      kind: 'unresolved',
      expression: source.read(range.start, range.end),
      location: source.location(range.start, range.end),
      component: source.component,
    },
  ]
}

export function extractClassExpression(
  expression: Expression,
  source: SvelteSource,
  certainty: ClassCertainty = 'static',
): readonly ClassReference[] {
  function unresolved(node: unknown): readonly ClassReference[] {
    return unresolvedClassExpression(node, source)
  }

  function literal(node: Expression, kind: ClassCertainty): readonly ClassReference[] | undefined {
    const range = readAstRange(node)

    if (!range || range.end > source.content.length) {
      return undefined
    }

    if (node.type === 'Identifier') {
      return extractJavaScriptClasses(range.start, range.end, node.name, source, kind)
    }

    if (node.type === 'Literal' && typeof node.value === 'string') {
      return extractJavaScriptClasses(range.start + 1, range.end - 1, node.value, source, kind)
    }

    if (node.type === 'TemplateLiteral') {
      const quasi = node.quasis[0]

      if (
        node.expressions.length !== 0 ||
        node.quasis.length !== 1 ||
        typeof quasi?.value.cooked !== 'string'
      ) {
        return undefined
      }

      return extractJavaScriptClasses(
        range.start + 1,
        range.end - 1,
        quasi.value.cooked,
        source,
        kind,
        'template',
      )
    }

    return undefined
  }

  function visit(node: Expression, kind: ClassCertainty, depth: number): readonly ClassReference[] {
    if (depth >= maxExpressionDepth) {
      return unresolved(node)
    }

    const unwrapped = unwrapExpression(node)

    if (unwrapped) {
      return visit(unwrapped, kind, depth + 1)
    }

    switch (node.type) {
      case 'Literal':
        if (typeof node.value === 'string') {
          return literal(node, kind) ?? unresolved(node)
        }

        if (node.value === null || typeof node.value === 'boolean' || node.value === 0) {
          return []
        }

        return unresolved(node)

      case 'TemplateLiteral':
        return (
          literal(node, kind) ??
          extractComposedClasses(node, source, kind, depth) ??
          unresolved(node)
        )

      case 'BinaryExpression':
        return extractComposedClasses(node, source, kind, depth) ?? unresolved(node)

      case 'ArrayExpression':
        return node.elements.flatMap((element) => {
          if (!element) {
            return []
          }

          return element.type === 'SpreadElement'
            ? unresolved(element)
            : visit(element, kind, depth + 1)
        })

      case 'ObjectExpression': {
        const lastProperties = new Map<string, unknown>()
        let uncertainKeys = false

        for (const property of node.properties) {
          if (
            property.type !== 'Property' ||
            property.computed ||
            property.kind !== 'init' ||
            property.method
          ) {
            uncertainKeys = true
            continue
          }

          const key = property.key
          const name =
            key.type === 'Identifier'
              ? key.name
              : key.type === 'Literal' && typeof key.value === 'string'
                ? key.value
                : undefined

          if (name === undefined || name === '__proto__') {
            uncertainKeys = true
            continue
          }

          lastProperties.set(name, property)
        }

        return node.properties.flatMap((property): readonly ClassReference[] => {
          if (
            property.type !== 'Property' ||
            property.computed ||
            property.kind !== 'init' ||
            property.method
          ) {
            return unresolved(property)
          }

          const key = property.key
          const name =
            key.type === 'Identifier'
              ? key.name
              : key.type === 'Literal' && typeof key.value === 'string'
                ? key.value
                : undefined

          if (name === undefined || name === '__proto__') {
            return unresolved(property)
          }

          if (lastProperties.get(name) !== property) {
            return []
          }

          const value = property.value

          const truthiness =
            value.type === 'Literal' ? classifyPrimitiveTruthiness(value.value) : 'unknown'

          if (truthiness === 'falsy') {
            return []
          }

          const propertyCertainty = !uncertainKeys && truthiness === 'truthy' ? kind : 'possible'

          if (key.type !== 'Identifier' && key.type !== 'Literal') {
            return unresolved(property)
          }

          return literal(key, propertyCertainty) ?? unresolved(property)
        })
      }

      case 'ConditionalExpression':
        return [
          ...visit(node.consequent, 'possible', depth + 1),
          ...visit(node.alternate, 'possible', depth + 1),
        ]

      case 'LogicalExpression':
        if (node.operator === '&&') {
          return [...unresolved(node.left), ...visit(node.right, 'possible', depth + 1)]
        }

        return [
          ...visit(node.left, 'possible', depth + 1),
          ...visit(node.right, 'possible', depth + 1),
        ]

      default:
        return unresolved(node)
    }
  }

  return visit(expression, certainty, 0)
}
