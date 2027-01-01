import type { MarkupDynamicAttribute } from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { ElementNode } from '@vue/compiler-dom'
import type { VueSource } from './source.js'

export function normalizeDynamicAttributes(
  element: ElementNode,
  source: VueSource,
): readonly MarkupDynamicAttribute[] {
  const attributes: MarkupDynamicAttribute[] = []

  for (const property of element.props) {
    if (property.type !== NodeTypes.DIRECTIVE || property.name !== 'bind') {
      continue
    }

    const argument = property.arg
    const expression = property.exp

    if (argument && argument.type !== NodeTypes.SIMPLE_EXPRESSION) {
      continue
    }

    if (argument && !argument.isStatic) {
      if (!expression || expression.type !== NodeTypes.SIMPLE_EXPRESSION) {
        continue
      }

      attributes.push({
        kind: 'dynamic-name',
        nameExpression: argument.content,
        expression: source.read(expression.loc.start.offset, expression.loc.end.offset),
        location: source.location(property.loc.start.offset, property.loc.end.offset),
        nameLocation: source.location(argument.loc.start.offset, argument.loc.end.offset),
        expressionLocation: source.location(expression.loc.start.offset, expression.loc.end.offset),
      })

      continue
    }

    if (property.modifiers.some((modifier) => modifier.content === 'camel')) {
      continue
    }

    const expressionNode = expression ?? argument

    if (!expressionNode || expressionNode.type !== NodeTypes.SIMPLE_EXPRESSION) {
      continue
    }

    if (!expression && argument && !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(argument.content)) {
      continue
    }

    const location = source.location(property.loc.start.offset, property.loc.end.offset)
    const expressionLocation = source.location(
      expressionNode.loc.start.offset,
      expressionNode.loc.end.offset,
    )
    const text = source.read(expressionNode.loc.start.offset, expressionNode.loc.end.offset)

    if (!argument) {
      attributes.push({
        kind: 'spread',
        expression: text,
        location,
        expressionLocation,
      })

      continue
    }

    attributes.push({
      kind: 'expression',
      name: argument.content,
      expression: text,
      location,
      nameLocation: source.location(argument.loc.start.offset, argument.loc.end.offset),
      expressionLocation,
    })
  }

  return attributes
}
