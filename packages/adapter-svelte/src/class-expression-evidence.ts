import { createClassEvidence, mergeAlternativeClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { extractComposedClasses } from './class-composition.js'
import { applyClassContributions, type ClassContribution } from './class-contribution.js'
import { collectObjectClassContributions } from './class-object-contribution.js'
import { resolveClassStringValue } from './class-string-value.js'
import { classifyExpressionNullishness, classifyExpressionValue } from './expression-value.js'
import { unwrapExpression } from './expression.js'
import type { SvelteSource } from './source.js'

type Expression = AST.ExpressionTag['expression']
export type ClassExpressionNormalization = 'direct' | 'spread-falsy-uncertain'

type ExpressionMode = ClassExpressionNormalization | 'collection'

const maxExpressionDepth = 64
const maxExpressionVisits = 1024

function literalContributions(value: unknown, mode: ExpressionMode): readonly ClassContribution[] {
  if (value === null || value === undefined) {
    return []
  }

  if (typeof value === 'string') {
    return [{ kind: 'enable', names: [value] }]
  }

  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    if (mode === 'collection') {
      return typeof value === 'number' && Boolean(value)
        ? [{ kind: 'enable', names: [String(value)] }]
        : []
    }

    return [
      {
        kind: mode === 'spread-falsy-uncertain' && !value ? 'uncertain' : 'enable',
        names: [String(value)],
      },
    ]
  }

  return [{ kind: 'unknown' }]
}

export function analyzeClassExpressionEvidence(
  expression: Expression,
  source: SvelteSource,
  normalization: ClassExpressionNormalization = 'direct',
): MarkupClassEvidence {
  let visits = 0

  function visitSpread(
    node: Expression,
    initial: MarkupClassEvidence,
    depth: number,
  ): MarkupClassEvidence {
    if (depth >= maxExpressionDepth || visits >= maxExpressionVisits) {
      return applyClassContributions(initial, [{ kind: 'unknown' }])
    }

    visits += 1

    const unwrapped = unwrapExpression(node)

    if (unwrapped && unwrapped !== node) {
      return visitSpread(unwrapped, initial, depth + 1)
    }

    if (node.type === 'ArrayExpression') {
      return visit(node, initial, 'collection', depth + 1)
    }

    return applyClassContributions(initial, [{ kind: 'unknown' }])
  }

  function visit(
    node: Expression,
    initial: MarkupClassEvidence,
    mode: ExpressionMode,
    depth: number,
  ): MarkupClassEvidence {
    if (depth >= maxExpressionDepth || visits >= maxExpressionVisits) {
      return applyClassContributions(initial, [{ kind: 'unknown' }])
    }

    visits += 1

    const unwrapped = unwrapExpression(node)

    if (unwrapped && unwrapped !== node) {
      return visit(unwrapped, initial, mode, depth + 1)
    }

    switch (node.type) {
      case 'Literal':
        return applyClassContributions(initial, literalContributions(node.value, mode))

      case 'TemplateLiteral':
      case 'BinaryExpression': {
        const value = resolveClassStringValue(node)

        if (value !== undefined) {
          return applyClassContributions(initial, [{ kind: 'enable', names: [value] }])
        }

        const references = extractComposedClasses(node, source, 'static', depth)

        const names: string[] = []

        for (const reference of references ?? []) {
          if (reference.kind !== 'unresolved') {
            names.push(reference.name)
          }
        }

        return applyClassContributions(initial, [
          { kind: 'unknown-addition' },
          { kind: 'enable', names },
        ])
      }

      case 'UnaryExpression': {
        switch (node.operator) {
          case 'void':
            return initial

          case '!': {
            if (mode === 'collection') {
              return initial
            }

            const value = classifyExpressionValue(node.argument)

            if (value === 'unknown') {
              return mergeAlternativeClassEvidence([
                applyClassContributions(initial, literalContributions(true, mode)),
                applyClassContributions(initial, literalContributions(false, mode)),
              ])
            }

            return applyClassContributions(initial, literalContributions(value !== 'truthy', mode))
          }

          case 'typeof':
            return mergeAlternativeClassEvidence(
              [
                'undefined',
                'object',
                'boolean',
                'number',
                'bigint',
                'string',
                'symbol',
                'function',
              ].map((value) => applyClassContributions(initial, literalContributions(value, mode))),
            )

          case 'delete':
            return mode === 'collection'
              ? initial
              : mergeAlternativeClassEvidence([
                  applyClassContributions(initial, literalContributions(true, mode)),
                  applyClassContributions(initial, literalContributions(false, mode)),
                ])

          case '+':
          case '-':
          case '~': {
            const argument = unwrapExpression(node.argument) ?? node.argument

            if (argument.type === 'Literal' && typeof argument.value === 'number') {
              const value =
                node.operator === '+'
                  ? +argument.value
                  : node.operator === '-'
                    ? -argument.value
                    : ~argument.value

              return applyClassContributions(initial, literalContributions(value, mode))
            }

            return applyClassContributions(initial, [{ kind: 'unknown-addition' }])
          }

          default:
            return applyClassContributions(initial, [{ kind: 'unknown' }])
        }
      }

      case 'LogicalExpression': {
        const leftValue = classifyExpressionValue(node.left)

        const visitLeft = () => visit(node.left, initial, mode, depth + 1)

        const visitRight = () => visit(node.right, initial, mode, depth + 1)

        if (node.operator === '??') {
          const nullishness = classifyExpressionNullishness(node.left)

          if (nullishness === 'nullish') {
            return visitRight()
          }

          if (nullishness === 'non-nullish') {
            return visitLeft()
          }

          return mergeAlternativeClassEvidence([visitLeft(), visitRight()])
        }

        if (leftValue === 'truthy') {
          return node.operator === '&&' ? visitRight() : visitLeft()
        }

        if (leftValue === 'false' || leftValue === 'other-falsy') {
          return node.operator === '&&' ? visitLeft() : visitRight()
        }

        if (node.operator === '&&') {
          const shortCircuitEvidence =
            mode === 'collection'
              ? initial
              : createClassEvidence(
                  initial.established,
                  [...initial.possible, 'false', '0', 'NaN'],
                  initial.complete,
                )

          return mergeAlternativeClassEvidence([shortCircuitEvidence, visitRight()])
        }

        return mergeAlternativeClassEvidence([visitLeft(), visitRight()])
      }

      case 'ConditionalExpression': {
        const condition = classifyExpressionValue(node.test)

        if (condition === 'truthy') {
          return visit(node.consequent, initial, mode, depth + 1)
        }

        if (condition === 'false' || condition === 'other-falsy') {
          return visit(node.alternate, initial, mode, depth + 1)
        }

        return mergeAlternativeClassEvidence([
          visit(node.consequent, initial, mode, depth + 1),
          visit(node.alternate, initial, mode, depth + 1),
        ])
      }

      case 'ArrayExpression': {
        let evidence = initial

        for (const element of node.elements) {
          if (visits >= maxExpressionVisits) {
            return applyClassContributions(evidence, [{ kind: 'unknown' }])
          }

          if (!element) {
            visits += 1
            continue
          }

          if (element.type === 'SpreadElement') {
            visits += 1

            evidence = visitSpread(element.argument, evidence, depth + 1)

            continue
          }

          evidence = visit(element, evidence, 'collection', depth + 1)
        }

        return evidence
      }

      case 'ObjectExpression':
        return applyClassContributions(initial, collectObjectClassContributions(node))

      default:
        return applyClassContributions(initial, [{ kind: 'unknown' }])
    }
  }

  return visit(expression, createClassEvidence([], [], true), normalization, 0)
}
