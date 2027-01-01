import { orderObjectProperties } from '@deansu/adapter-utils'
import type { Node, ObjectExpression } from '@babel/types'
import { resolveClassStringValue } from './class-string-value.js'

export interface KnownObjectProperty {
  readonly name: string
  readonly value: Node
  readonly uncertain: boolean
}

export interface ObjectProperties {
  readonly properties: readonly KnownObjectProperty[]
  readonly complete: boolean
}

const maxProperties = 1024
const maxObjectDepth = 64

export function resolveObjectLiteral(node: Node, depth = 0): ObjectExpression | undefined {
  if (depth >= maxObjectDepth) {
    return undefined
  }

  switch (node.type) {
    case 'ObjectExpression':
      return node

    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
      return resolveObjectLiteral(node.expression, depth + 1)

    default:
      return undefined
  }
}

function getPropertyName(property: ObjectExpression['properties'][number]): string | undefined {
  if (property.type === 'SpreadElement') {
    return undefined
  }

  const { key } = property

  if (!property.computed && key.type === 'Identifier') {
    return key.name
  }

  if (key.type === 'NumericLiteral') {
    return String(key.value)
  }

  return resolveClassStringValue(key)
}

export function collectObjectProperties(node: ObjectExpression): ObjectProperties {
  const properties = new Map<string, KnownObjectProperty>()
  let complete = true
  let visits = 0

  function markUnknown(): void {
    complete = false

    for (const [name, property] of properties) {
      properties.set(name, { ...property, uncertain: true })
    }
  }

  function visit(object: ObjectExpression, depth: number, spread: boolean): void {
    if (depth >= maxObjectDepth) {
      markUnknown()
      return
    }

    for (const property of object.properties) {
      if (visits >= maxProperties) {
        markUnknown()
        break
      }

      visits += 1

      if (property.type === 'SpreadElement') {
        const operand = resolveObjectLiteral(property.argument)

        if (operand) {
          visit(operand, depth + 1, true)
        } else {
          markUnknown()
        }

        continue
      }

      const name = getPropertyName(property)

      if (name === undefined) {
        markUnknown()
        continue
      }

      if (property.type === 'ObjectMethod') {
        properties.set(name, {
          name,
          value: property,
          uncertain: false,
        })
        continue
      }

      if (property.type !== 'ObjectProperty') {
        markUnknown()
        continue
      }

      if (name === '__proto__' && !property.computed && !property.shorthand) {
        if (!spread) {
          complete = false
        }

        continue
      }

      properties.set(name, {
        name,
        value: property.value,
        uncertain: false,
      })
    }
  }

  visit(node, 0, false)

  return {
    properties: orderObjectProperties(properties.values()),
    complete,
  }
}
