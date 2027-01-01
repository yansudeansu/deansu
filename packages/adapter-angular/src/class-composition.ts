import {
  Binary,
  LiteralPrimitive,
  ParenthesizedExpression,
  TemplateLiteral,
  type AST,
} from '@angular/compiler'
import {
  analyzeStringComposition,
  createStringMapping,
  mapJavaScriptString,
  type StringCompositionFragment,
} from '@deansu/adapter-utils'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import type { ClassWhitespaceMode } from './class-token.js'

const maxExpressionDepth = 64

function collectStringComposition(
  expression: AST,
  source: AngularAttributeValueSource,
  initialDepth: number,
): readonly StringCompositionFragment[] | undefined {
  function validRange(start: number, end: number): boolean {
    return (
      Number.isInteger(start) &&
      Number.isInteger(end) &&
      start >= 0 &&
      end >= start &&
      end <= source.value.length
    )
  }

  function unknown(node: AST): StringCompositionFragment[] | undefined {
    const { start, end } = node.span

    if (!validRange(start, end) || start === end) {
      return undefined
    }

    return [{ kind: 'unknown', startOffset: start, endOffset: end }]
  }

  function known(
    start: number,
    end: number,
    value: string,
    context: 'string' | 'template',
  ): StringCompositionFragment[] | undefined {
    if (!validRange(start, end)) {
      return undefined
    }

    const raw = source.value.slice(start, end)
    if (raw === value) {
      const mapping = createStringMapping()

      mapping.appendLiteral(raw, 0)

      const mapped = mapping.finish(value)

      return mapped ? [{ kind: 'known', mapped, startOffset: start }] : undefined
    }

    const mapped = mapJavaScriptString(raw, value, context)

    return mapped ? [{ kind: 'known', mapped, startOffset: start }] : undefined
  }

  function collect(node: AST, depth: number): StringCompositionFragment[] | undefined {
    if (depth >= maxExpressionDepth) {
      return undefined
    }

    if (node instanceof LiteralPrimitive && typeof node.value === 'string') {
      const { start, end } = node.span
      const opening = source.value[start]
      const closing = source.value[end - 1]

      if (
        !validRange(start, end) ||
        end - start < 2 ||
        opening !== closing ||
        (opening !== "'" && opening !== '"')
      ) {
        return undefined
      }

      return known(start + 1, end - 1, node.value, 'string')
    }

    if (node instanceof TemplateLiteral) {
      if (node.elements.length !== node.expressions.length + 1) {
        return undefined
      }

      const fragments: StringCompositionFragment[] = []

      for (const [index, element] of node.elements.entries()) {
        let { start, end } = element.span

        if (!validRange(start, end)) {
          return undefined
        }

        if (index === 0) {
          if (source.value[start] !== '`') {
            return undefined
          }

          start += 1
        }

        if (index === node.elements.length - 1) {
          if (source.value[end - 1] !== '`') {
            return undefined
          }

          end -= 1
        }

        const text = known(start, end, element.text, 'template')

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

    if (node instanceof Binary && node.operation === '+') {
      const left = collect(node.left, depth + 1)
      const right = collect(node.right, depth + 1)

      if (!left && !right) {
        return undefined
      }

      const leftFragments = left ?? unknown(node.left)
      const rightFragments = right ?? unknown(node.right)

      return leftFragments && rightFragments ? [...leftFragments, ...rightFragments] : undefined
    }

    if (node instanceof ParenthesizedExpression) {
      return collect(node.expression, depth + 1)
    }

    return undefined
  }

  return collect(expression, initialDepth)
}

export function readCompleteStringComposition(
  expression: AST,
  source: AngularAttributeValueSource,
  initialDepth = 0,
): string | undefined {
  const fragments = collectStringComposition(expression, source, initialDepth)

  if (fragments === undefined) {
    return undefined
  }

  const values: string[] = []

  for (const fragment of fragments) {
    if (fragment.kind !== 'known') {
      return undefined
    }

    values.push(fragment.mapped.value)
  }

  return values.join('')
}

export function extractComposedClasses(
  expression: AST,
  source: AngularAttributeValueSource,
  kind: 'static' | 'possible',
  component?: SourceLocation,
  initialDepth = 0,
  whitespaceMode: ClassWhitespaceMode = 'css',
): readonly ClassReference[] | undefined {
  const fragments = collectStringComposition(expression, source, initialDepth)

  if (!fragments) {
    return undefined
  }

  const findings = analyzeStringComposition(
    fragments,
    whitespaceMode === 'angular' ? 'javascript' : 'css',
  )

  return findings?.map((finding): ClassReference => {
    const location = source.location(finding.startOffset, finding.endOffset)
    const ownership = component === undefined ? {} : { component }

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
