import type { Node } from '@babel/types'
import {
  analyzeStringComposition,
  mapJavaScriptString,
  type StringCompositionFragment,
} from '@deansu/adapter-utils'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import { getNodeLocation } from './node-source.js'
import type { ReactSource } from './source.js'

const maxExpressionDepth = 64

export function extractComposedClasses(
  expression: Node,
  source: ReactSource,
  kind: 'static' | 'possible',
  component?: SourceLocation,
  initialDepth = 0,
): readonly ClassReference[] | undefined {
  function unknown(node: Node): StringCompositionFragment[] | undefined {
    const location = getNodeLocation(node, source)

    return location
      ? [
          {
            kind: 'unknown',
            startOffset: location.range.start.offset,
            endOffset: location.range.end.offset,
          },
        ]
      : undefined
  }

  function known(
    node: Node,
    value: string,
    context: 'string' | 'template',
  ): StringCompositionFragment[] | undefined {
    const location = getNodeLocation(node, source)

    if (!location) {
      return undefined
    }

    const inset = context === 'string' ? 1 : 0
    const start = location.range.start.offset + inset
    const end = location.range.end.offset - inset

    if (end < start) {
      return undefined
    }

    const mapped = mapJavaScriptString(source.read(start, end), value, context)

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
        return collect(node.expression, depth + 1)

      default:
        return undefined
    }
  }

  const fragments = collect(expression, initialDepth)

  if (!fragments) {
    return undefined
  }

  const findings = analyzeStringComposition(fragments)

  return findings?.map((finding): ClassReference => {
    const location = source.location(finding.startOffset, finding.endOffset)
    const ownership = component ? { component } : {}

    return finding.kind === 'known'
      ? { kind, name: finding.name, location, ...ownership }
      : {
          kind: 'unresolved',
          expression: source.read(finding.startOffset, finding.endOffset),
          location,
          ...ownership,
        }
  })
}
