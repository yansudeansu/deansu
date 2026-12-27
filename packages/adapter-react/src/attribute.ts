import type { JSXOpeningElement } from '@babel/types'
import type { MarkupAttribute, MarkupDynamicAttribute } from '@deansu/contracts'
import { getJSXName } from './name.js'
import { getNodeLocation, getNodeText } from './node-source.js'
import type { ReactSource } from './source.js'

interface ReactAttributes {
  readonly attributes: readonly MarkupAttribute[]
  readonly dynamicAttributes: readonly MarkupDynamicAttribute[]
}

export function normalizeAttributes(
  opening: JSXOpeningElement,
  source: ReactSource,
): ReactAttributes {
  const attributes: MarkupAttribute[] = []
  const dynamicAttributes: MarkupDynamicAttribute[] = []

  for (const attribute of opening.attributes) {
    const location = getNodeLocation(attribute, source)

    if (!location) {
      continue
    }

    if (attribute.type === 'JSXSpreadAttribute') {
      const expression = getNodeText(attribute.argument, source)
      const expressionLocation = getNodeLocation(attribute.argument, source)

      if (expression !== undefined && expressionLocation) {
        dynamicAttributes.push({
          kind: 'spread',
          expression,
          location,
          expressionLocation,
        })
      }

      continue
    }

    const name = getJSXName(attribute.name)
    const nameLocation = getNodeLocation(attribute.name, source)

    if (!nameLocation) {
      continue
    }

    const value = attribute.value

    if (!value) {
      attributes.push({
        name,
        value: 'true',
        location,
        nameLocation,
      })

      continue
    }

    if (value.type === 'StringLiteral') {
      const valueLocation = getNodeLocation(value, source)

      if (valueLocation) {
        attributes.push({
          name,
          value: value.value,
          location,
          nameLocation,
          valueLocation: source.location(
            valueLocation.range.start.offset + 1,
            valueLocation.range.end.offset - 1,
          ),
        })
      }

      continue
    }

    const expressionNode = value.type === 'JSXExpressionContainer' ? value.expression : value

    const expression = getNodeText(expressionNode, source)
    const expressionLocation = getNodeLocation(expressionNode, source)

    if (expression !== undefined && expressionLocation) {
      dynamicAttributes.push({
        kind: 'expression',
        name,
        expression,
        location,
        nameLocation,
        expressionLocation,
      })
    }
  }

  return { attributes, dynamicAttributes }
}
