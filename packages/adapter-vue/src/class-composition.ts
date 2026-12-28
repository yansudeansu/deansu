import type { Node } from '@babel/types'
import {
  analyzeStringComposition,
  mapJavaScriptString,
  type StringCompositionFragment,
} from '@deansu/adapter-utils'
import type { ClassReference } from '@deansu/contracts'
import type { VueExpression } from './expression.js'

const maxExpressionDepth = 64

export function extractComposedClasses(
  node: Node,
  expression: VueExpression,
  kind: 'static' | 'possible',
  initialDepth = 0,
): readonly ClassReference[] | undefined {
  function unknown(node: Node): StringCompositionFragment[] | undefined {
    if (node.start == null || node.end == null || !expression.location(node.start, node.end)) {
      return undefined
    }

    return [
      {
        kind: 'unknown',
        startOffset: node.start,
        endOffset: node.end,
      },
    ]
  }

  function known(
    node: Node,
    value: string,
    context: 'string' | 'template',
  ): StringCompositionFragment[] | undefined {
    if (node.start == null || node.end == null) {
      return undefined
    }

    const inset = context === 'string' ? 1 : 0
    const start = node.start + inset
    const end = node.end - inset

    if (start < 0 || end < start || end > expression.mapped.value.length) {
      return undefined
    }

    const raw = expression.mapped.value.slice(start, end)
    const mapped = mapJavaScriptString(raw, value, context)

    return mapped ? [{ kind: 'known', mapped, startOffset: start }] : undefined
  }

  function collect(node: Node, depth: number): StringCompositionFragment[] | undefined {
    if (depth >= maxExpressionDepth) {
      return undefined
    }

    switch (node.type) {
      case 'StringLiteral':
        return known(node, node.value, 'string')

      case 'TemplateLiteral': {
        if (node.quasis.length !== node.expressions.length + 1) {
          return undefined
        }

        const fragments: StringCompositionFragment[] = []

        for (const [index, quasi] of node.quasis.entries()) {
          if (typeof quasi.value.cooked !== 'string') {
            return undefined
          }

          const text = known(quasi, quasi.value.cooked, 'template')

          if (!text) {
            return undefined
          }

          fragments.push(...text)

          const substitution = node.expressions[index]

          if (substitution) {
            const value = collect(substitution, depth + 1) ?? unknown(substitution)

            if (!value) {
              return undefined
            }

            fragments.push(...value)
          }
        }

        return fragments
      }

      case 'BinaryExpression': {
        if (node.operator !== '+') {
          return undefined
        }

        const left = collect(node.left, depth + 1)
        const right = collect(node.right, depth + 1)

        if (!left && !right) {
          return undefined
        }

        const leftFragments = left ?? unknown(node.left)
        const rightFragments = right ?? unknown(node.right)

        return leftFragments && rightFragments ? [...leftFragments, ...rightFragments] : undefined
      }

      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
        return collect(node.expression, depth + 1)

      default:
        return undefined
    }
  }

  const fragments = collect(node, initialDepth)

  if (!fragments) {
    return undefined
  }

  const findings = analyzeStringComposition(fragments)

  if (!findings) {
    return undefined
  }

  const references: ClassReference[] = []

  for (const finding of findings) {
    const location = expression.location(finding.startOffset, finding.endOffset)

    if (!location) {
      return undefined
    }

    references.push(
      finding.kind === 'known'
        ? { kind, name: finding.name, location }
        : {
            kind: 'unresolved',
            expression: expression.read(location),
            location,
          },
    )
  }

  return references
}
