import {
  analyzeStringComposition,
  mapJavaScriptString,
  type StringCompositionFragment,
} from '@deansu/adapter-utils'
import type { ClassReference } from '@deansu/contracts'
import type { AST } from 'svelte/compiler'
import { readAstRange } from './ast-location.js'
import type { ClassCertainty } from './class-literal.js'
import { unwrapExpression } from './expression.js'
import type { SvelteSource } from './source.js'

type Expression = AST.ExpressionTag['expression']

const maxExpressionDepth = 64
const maxExpressionVisits = 1024
const maxStringLength = 65536

export function extractComposedClasses(
  expression: Expression,
  source: SvelteSource,
  kind: ClassCertainty,
  initialDepth = 0,
): readonly ClassReference[] | undefined {
  let visits = 0
  let stringLength = 0
  let exhausted = false

  function consumeVisit(): boolean {
    visits += 1

    if (visits > maxExpressionVisits) {
      exhausted = true
    }

    return !exhausted
  }

  function unknown(node: unknown): StringCompositionFragment[] | undefined {
    const range = readAstRange(node)

    if (!range || range.end > source.content.length || range.start === range.end) {
      return undefined
    }

    return [
      {
        kind: 'unknown',
        startOffset: range.start,
        endOffset: range.end,
      },
    ]
  }

  function known(
    node: unknown,
    value: string,
    context: 'string' | 'template',
  ): StringCompositionFragment[] | undefined {
    const range = readAstRange(node)

    if (!range || range.end > source.content.length) {
      return undefined
    }

    stringLength += value.length

    if (stringLength > maxStringLength) {
      exhausted = true
      return undefined
    }

    const inset = context === 'string' ? 1 : 0
    const start = range.start + inset
    const end = range.end - inset

    if (end < start) {
      return undefined
    }

    const mapped = mapJavaScriptString(source.read(start, end), value, context)

    return mapped ? [{ kind: 'known', mapped, startOffset: start }] : undefined
  }

  function collect(node: Expression, depth: number): StringCompositionFragment[] | undefined {
    if (!consumeVisit() || depth >= maxExpressionDepth) {
      exhausted = true
      return undefined
    }

    const unwrapped = unwrapExpression(node)

    if (unwrapped) {
      return collect(unwrapped, depth + 1)
    }

    switch (node.type) {
      case 'Literal':
        return typeof node.value === 'string' ? known(node, node.value, 'string') : undefined

      case 'TemplateLiteral': {
        if (node.quasis.length !== node.expressions.length + 1) {
          return undefined
        }

        const fragments: StringCompositionFragment[] = []

        for (const [index, quasi] of node.quasis.entries()) {
          if (!consumeVisit()) {
            return undefined
          }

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

        const left =
          node.left.type === 'PrivateIdentifier' ? undefined : collect(node.left, depth + 1)
        const right = collect(node.right, depth + 1)

        if (!left && !right) {
          return undefined
        }

        const leftFragments = left ?? unknown(node.left)
        const rightFragments = right ?? unknown(node.right)

        return leftFragments && rightFragments ? [...leftFragments, ...rightFragments] : undefined
      }

      default:
        return undefined
    }
  }

  const fragments = collect(expression, initialDepth)

  if (!fragments || exhausted) {
    return undefined
  }

  const findings = analyzeStringComposition(fragments)

  return findings?.map((finding): ClassReference => {
    const location = source.location(finding.startOffset, finding.endOffset)

    return finding.kind === 'known'
      ? {
          kind,
          name: finding.name,
          location,
          component: source.component,
        }
      : {
          kind: 'unresolved',
          expression: source.read(finding.startOffset, finding.endOffset),
          location,
          component: source.component,
        }
  })
}
