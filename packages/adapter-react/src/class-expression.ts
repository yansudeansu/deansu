import type { Expression } from '@babel/types'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import { extractComposedClasses } from './class-composition.js'
import { extractStringLiteralClasses, extractTemplateLiteralClasses } from './class-literal.js'
import type { createJSXStringMapper } from './jsx-string.js'
import { getNodeLocation, getNodeText } from './node-source.js'
import type { ReactSource } from './source.js'

const maxExpressionDepth = 64

export function extractClassExpression(
  expression: Expression,
  source: ReactSource,
  mapString: ReturnType<typeof createJSXStringMapper>,
  component?: SourceLocation,
): readonly ClassReference[] {
  function unresolved(node: Expression): readonly ClassReference[] {
    const location = getNodeLocation(node, source)
    const text = getNodeText(node, source)

    if (!location || text === undefined) {
      return []
    }

    return [
      {
        kind: 'unresolved',
        expression: text,
        location,
        ...(component ? { component } : {}),
      },
    ]
  }

  function visit(
    node: Expression,
    kind: 'static' | 'possible',
    depth: number,
  ): readonly ClassReference[] {
    if (depth >= maxExpressionDepth) {
      return unresolved(node)
    }

    switch (node.type) {
      case 'StringLiteral':
        return (
          extractStringLiteralClasses(node, source, mapString, 'javascript', kind, component) ??
          unresolved(node)
        )

      case 'TemplateLiteral':
        return (
          extractTemplateLiteralClasses(node, source, kind, component) ??
          extractComposedClasses(node, source, kind, component, depth) ??
          unresolved(node)
        )

      case 'BinaryExpression':
        return extractComposedClasses(node, source, kind, component, depth) ?? unresolved(node)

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
        return visit(node.expression, kind, depth + 1)

      default:
        return unresolved(node)
    }
  }

  return visit(expression, 'static', 0)
}
