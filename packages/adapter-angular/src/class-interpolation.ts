import type { Interpolation, ParseSourceSpan } from '@angular/compiler'
import {
  analyzeStringComposition,
  createClassEvidence,
  createStringMapping,
  mergeAlternativeClassEvidence,
  type StringCompositionFragment,
} from '@deansu/adapter-utils'
import type { ClassReference, MarkupClassEvidence, SourceLocation } from '@deansu/contracts'
import { createAttributeValueFragment } from './attribute-value-fragment.js'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import {
  contributionFromEvidence,
  createNgClassStringContribution,
  mergeAlternativeClassContributions,
  type ClassContribution,
} from './class-contribution.js'
import { extractClassExpression } from './class-expression.js'
import {
  readInterpolationString,
  readInterpolationStringAlternatives,
} from './class-string-value.js'
import { extractClassTokens, type ClassWhitespaceMode } from './class-token.js'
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
  whitespaceMode: ClassWhitespaceMode = 'css',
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

  const tokenPattern = whitespaceMode === 'angular' ? /\S+/gu : /[^\t\n\f\r ]+/g

  for (const { 0: token, index: start } of masked.matchAll(tokenPattern)) {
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

      references.push(...extractClassTokens(fragment, 'static', component, whitespaceMode))
      continue
    }

    if (expression.start === start && expression.end === end) {
      const extracted = extractClassExpression(
        expression.expression,
        expression.source,
        component,
        false,
        whitespaceMode,
      )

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

const maxInterpolationAlternatives = 32

function readInterpolationAlternatives(
  fragments: readonly AngularInterpolationFragment[],
): readonly string[] | undefined {
  let alternatives = ['']

  for (const fragment of fragments) {
    const values =
      fragment.kind === 'static'
        ? [fragment.source.value]
        : readInterpolationStringAlternatives(fragment.expression, fragment.source)

    if (values === undefined) {
      return undefined
    }

    const combined = new Set<string>()

    for (const prefix of alternatives) {
      for (const value of values) {
        combined.add(prefix + value)

        if (combined.size > maxInterpolationAlternatives) {
          return undefined
        }
      }
    }

    alternatives = [...combined]
  }

  return alternatives
}

export function analyzeClassInterpolationEvidence(
  fragments: readonly AngularInterpolationFragment[],
  normalizeWhitespace = false,
): MarkupClassEvidence {
  const alternatives = readInterpolationAlternatives(fragments)

  if (alternatives !== undefined) {
    return mergeAlternativeClassEvidence(
      alternatives.map((value) =>
        createClassEvidence([normalizeWhitespace ? value.replace(/\s/gu, ' ') : value], [], true),
      ),
    )
  }

  return analyzePartialInterpolationEvidence(fragments, normalizeWhitespace)
}

function analyzePartialInterpolationEvidence(
  fragments: readonly AngularInterpolationFragment[],
  normalizeWhitespace: boolean,
): MarkupClassEvidence {
  const composition: StringCompositionFragment[] = []
  let offset = 0

  for (const fragment of fragments) {
    const value =
      fragment.kind === 'static'
        ? fragment.source.value
        : readInterpolationString(fragment.expression, fragment.source)

    if (value === undefined) {
      composition.push({
        kind: 'unknown',
        startOffset: offset,
        endOffset: offset + 1,
      })

      offset += 1
      continue
    }

    const normalized = normalizeWhitespace ? value.replace(/\s/gu, ' ') : value

    const mapping = createStringMapping()

    mapping.appendLiteral(normalized, 0)

    const mapped = mapping.finish(normalized)

    if (mapped === undefined) {
      return createClassEvidence([], [], false)
    }

    composition.push({
      kind: 'known',
      mapped,
      startOffset: offset,
    })

    offset += value.length
  }

  const findings = analyzeStringComposition(composition)

  if (findings === undefined) {
    return createClassEvidence([], [], false)
  }

  return createClassEvidence(
    findings.flatMap((finding) => (finding.kind === 'known' ? [finding.name] : [])),
    [],
    findings.every((finding) => finding.kind === 'known'),
  )
}

/**
 * Preserves directive string keys without applying native class
 * attribute whitespace semantics.
 */
export function analyzeNgClassInterpolationContribution(
  fragments: readonly AngularInterpolationFragment[],
): ClassContribution {
  const alternatives = readInterpolationAlternatives(fragments)

  if (alternatives !== undefined) {
    return mergeAlternativeClassContributions(alternatives.map(createNgClassStringContribution))
  }

  const contribution = contributionFromEvidence(
    analyzePartialInterpolationEvidence(fragments, true),
  )

  return {
    ...contribution,
    rawKeys: {
      operations: new Map(contribution.operations),
      complete: contribution.complete,
    },
  }
}
