import type { Node } from '@babel/types'
import { classifyPrimitiveTruthiness } from '@deansu/adapter-utils'
import type { ClassReference } from '@deansu/contracts'
import { extractComposedClasses } from './class-composition.js'
import { extractLiteralClasses } from './class-literal.js'
import type { VueExpression } from './expression.js'

const maxExpressionDepth = 64

type ClassCertainty = 'static' | 'possible'

export function extractClassExpression(expression: VueExpression): readonly ClassReference[] {
  function unresolved(node: Node): readonly ClassReference[] {
    if (node.start == null || node.end == null) {
      return []
    }

    const location = expression.location(node.start, node.end)

    if (!location) {
      return []
    }

    return [
      {
        kind: 'unresolved',
        expression: expression.read(location),
        location,
      },
    ]
  }

  function visit(node: Node, kind: ClassCertainty, depth: number): readonly ClassReference[] {
    if (depth >= maxExpressionDepth) {
      return unresolved(node)
    }

    switch (node.type) {
      case 'StringLiteral':
        return extractLiteralClasses(node, expression, kind) ?? unresolved(node)

      case 'TemplateLiteral':
        return (
          extractLiteralClasses(node, expression, kind) ??
          extractComposedClasses(node, expression, kind, depth) ??
          unresolved(node)
        )

      case 'BinaryExpression':
        return extractComposedClasses(node, expression, kind, depth) ?? unresolved(node)

      case 'ArrayExpression':
        return node.elements.flatMap((element) => (element ? visit(element, kind, depth + 1) : []))

      case 'ObjectExpression': {
        const lastProperties = new Map<string, Node>()
        let uncertainKeys = false

        for (const property of node.properties) {
          if (property.type !== 'ObjectProperty' || property.computed) {
            uncertainKeys = true
            continue
          }

          const { key } = property

          if (key.type !== 'Identifier' && key.type !== 'StringLiteral') {
            uncertainKeys = true
            continue
          }

          const name = key.type === 'Identifier' ? key.name : key.value

          if (name === '__proto__' && !property.shorthand) {
            uncertainKeys = true
            continue
          }

          lastProperties.set(name, property)
        }

        return node.properties.flatMap((property): readonly ClassReference[] => {
          if (property.type !== 'ObjectProperty' || property.computed) {
            return unresolved(property)
          }

          const { key, value } = property

          if (key.type !== 'Identifier' && key.type !== 'StringLiteral') {
            return unresolved(property)
          }

          const name = key.type === 'Identifier' ? key.name : key.value

          if (name === '__proto__' && !property.shorthand) {
            return unresolved(property)
          }

          if (lastProperties.get(name) !== property) {
            return []
          }

          const truthiness =
            value.type === 'NullLiteral'
              ? classifyPrimitiveTruthiness(null)
              : value.type === 'BooleanLiteral' ||
                  value.type === 'NumericLiteral' ||
                  value.type === 'StringLiteral'
                ? classifyPrimitiveTruthiness(value.value)
                : 'unknown'

          if (truthiness === 'falsy') {
            return []
          }

          const certainty = !uncertainKeys && truthiness === 'truthy' ? kind : 'possible'

          return extractLiteralClasses(key, expression, certainty) ?? unresolved(property)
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

      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
        return visit(node.expression, kind, depth + 1)

      case 'BooleanLiteral':
      case 'NullLiteral':
      case 'NumericLiteral':
        return []

      default:
        return unresolved(node)
    }
  }

  return visit(expression.ast, 'static', 0)
}
