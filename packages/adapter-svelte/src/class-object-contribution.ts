import type { AST } from 'svelte/compiler'
import type { ClassContribution } from './class-contribution.js'
import { classifyExpressionValue, type ExpressionValue } from './expression-value.js'
import { collectObjectProperties, type KnownObjectProperty } from './object-properties.js'

type Expression = AST.ExpressionTag['expression']
type ObjectExpression = Extract<Expression, { type: 'ObjectExpression' }>

function classifyProperty(entry: KnownObjectProperty): ExpressionValue {
  if (entry.uncertain) {
    return 'unknown'
  }

  const { property } = entry

  if (property.kind !== 'init') {
    return 'unknown'
  }

  if (property.method) {
    return 'truthy'
  }

  const { value } = property

  switch (value.type) {
    case 'AssignmentPattern':
    case 'ArrayPattern':
    case 'ObjectPattern':
    case 'RestElement':
      return 'unknown'

    default:
      return classifyExpressionValue(value)
  }
}

export function collectObjectClassContributions(
  node: ObjectExpression,
): readonly ClassContribution[] {
  const result = collectObjectProperties(node)
  const contributions: ClassContribution[] = []

  for (const entry of result.properties) {
    if (entry.name.length === 0) {
      continue
    }

    const value = classifyProperty(entry)

    switch (value) {
      case 'truthy':
        contributions.push({
          kind: 'enable',
          names: [entry.name],
        })
        break

      case 'false':
        if (/[\v\u00a0\ufeff]/u.test(entry.name)) {
          contributions.push({ kind: 'unknown' })
        } else {
          contributions.push({
            kind: 'disable',
            names: [entry.name],
          })
        }
        break

      case 'unknown':
        if (/[\v\u00a0\ufeff]/u.test(entry.name)) {
          contributions.push({ kind: 'unknown' })
        } else {
          contributions.push({
            kind: 'uncertain',
            names: [entry.name],
          })
        }
        break

      case 'other-falsy':
        break
    }
  }

  if (!result.complete) {
    contributions.push({ kind: 'unknown' })
  }

  return contributions
}
