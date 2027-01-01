import { orderObjectProperties } from '@deansu/adapter-utils'
import type { AST } from 'svelte/compiler'
import { resolveClassStringValue } from './class-string-value.js'
import { unwrapExpression } from './expression.js'

type Expression = AST.ExpressionTag['expression']
type ObjectExpression = Extract<Expression, { type: 'ObjectExpression' }>
type Property = Extract<ObjectExpression['properties'][number], { type: 'Property' }>

export interface KnownObjectProperty {
  readonly name: string
  readonly property: Property
  readonly uncertain: boolean
}

export interface ObjectProperties {
  readonly properties: readonly KnownObjectProperty[]
  readonly complete: boolean
}

const maxObjectDepth = 64
const maxProperties = 1024

export function resolveObjectLiteral(node: Expression, depth = 0): ObjectExpression | undefined {
  if (depth >= maxObjectDepth) {
    return undefined
  }

  if (node.type === 'ObjectExpression') {
    return node
  }

  const unwrapped = unwrapExpression(node)

  return unwrapped ? resolveObjectLiteral(unwrapped, depth + 1) : undefined
}

function getPropertyName(property: Property): string | undefined {
  const { key } = property

  if (!property.computed && key.type === 'Identifier') {
    return key.name
  }

  if (key.type === 'Literal') {
    const { value } = key

    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint'
    ) {
      return String(value)
    }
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
      properties.set(name, {
        ...property,
        uncertain: true,
      })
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

      if (
        name === '__proto__' &&
        !property.computed &&
        !property.shorthand &&
        !property.method &&
        property.kind === 'init'
      ) {
        if (!spread) {
          complete = false
        }

        continue
      }

      properties.set(name, {
        name,
        property,
        uncertain: property.kind !== 'init',
      })
    }
  }

  visit(node, 0, false)

  return {
    properties: orderObjectProperties(properties.values()),
    complete,
  }
}
