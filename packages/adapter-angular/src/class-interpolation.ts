import type { Interpolation, ParseSourceSpan } from '@angular/compiler'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import { createAttributeValueFragment } from './attribute-value-fragment.js'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import { extractClassExpression } from './class-expression.js'
import { extractClassTokens } from './class-token.js'
import {
  extractInterpolationFragments,
  type AngularInterpolationFragment,
} from './interpolation-fragments.js'

type ExpressionFragment = Extract<AngularInterpolationFragment, { kind: 'expression' }>

export function extractClassInterpolation(
  interpolation: Interpolation,
  source: AngularAttributeValueSource,
  sourceSpan: ParseSourceSpan,
  component?: SourceLocation,
): readonly ClassReference[] | undefined {
  const fragments = extractInterpolationFragments(interpolation, source, sourceSpan)

  if (fragments === undefined) {
    return undefined
  }

  const expressions = fragments.filter(
    (fragment): fragment is ExpressionFragment => fragment.kind === 'expression',
  )

  const masked = fragments
    .map((fragment) =>
      fragment.kind === 'static'
        ? fragment.source.value
        : 'x'.repeat(fragment.end - fragment.start),
    )
    .join('')

  const references: ClassReference[] = []
  let expressionIndex = 0

  for (const { 0: token, index: start } of masked.matchAll(/[^\t\n\f\r ]+/g)) {
    const end = start + token.length

    while (expressionIndex < expressions.length) {
      const previous = expressions[expressionIndex]

      if (previous === undefined || previous.end > start) {
        break
      }

      expressionIndex += 1
    }

    const expression = expressions[expressionIndex]

    if (expression === undefined || expression.start >= end) {
      const fragment = createAttributeValueFragment(source, start, end)

      if (fragment === undefined) {
        return undefined
      }

      references.push(...extractClassTokens(fragment, 'static', component))
      continue
    }

    if (expression.start === start && expression.end === end) {
      const extracted = extractClassExpression(expression.expression, expression.source, component)

      if (extracted === undefined) {
        return undefined
      }

      references.push(...extracted)
      continue
    }

    references.push({
      kind: 'unresolved',
      expression: source.read(start, end),
      location: source.location(start, end),
      ...(component === undefined ? {} : { component }),
    })
  }

  return references
}
