import type { Node } from '@babel/types'

type StaticInlineStyleValue = string | number | boolean | null

export function getStaticInlineStyleValue(node: Node): StaticInlineStyleValue | undefined {
  switch (node.type) {
    case 'StringLiteral':
    case 'BooleanLiteral':
      return node.value

    case 'NumericLiteral':
      return Number.isFinite(node.value) ? node.value : undefined

    case 'NullLiteral':
      return null

    case 'UnaryExpression':
      if (
        (node.operator === '-' || node.operator === '+') &&
        node.argument.type === 'NumericLiteral' &&
        Number.isFinite(node.argument.value)
      ) {
        return node.operator === '-' ? -node.argument.value : node.argument.value
      }

      return undefined

    case 'TemplateLiteral':
      if (node.expressions.length === 0 && node.quasis.length === 1) {
        return node.quasis[0]?.value.cooked ?? undefined
      }

      return undefined

    default:
      return undefined
  }
}
