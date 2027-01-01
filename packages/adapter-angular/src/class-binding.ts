import { EmptyExpr, Interpolation } from '@angular/compiler'
import { createClassEvidence } from '@deansu/adapter-utils'
import type { ClassReference, MarkupClassEvidence, SourceLocation } from '@deansu/contracts'
import { mergeAlternativeClassReferences } from './alternative-class-references.js'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { createAttributeValueSource } from './attribute-value-mapping.js'
import type { ClassBindingScope } from './class-binding-scope.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import {
  contributionFromEvidence,
  prependNgClassStringContribution,
  type ClassContribution,
} from './class-contribution.js'
import { analyzeClassExpression, extractClassExpression } from './class-expression.js'
import {
  analyzeClassInterpolationEvidence,
  analyzeNgClassInterpolationContribution,
  extractClassInterpolation,
} from './class-interpolation.js'
import { readInterpolationString } from './class-string-value.js'
import type { ClassWhitespaceMode } from './class-token.js'
import { analyzeInterceptedClassExpression } from './intercepted-class-expression.js'
import { extractInterpolationFragments } from './interpolation-fragments.js'
import type { AngularTemplateSource } from './template-source-mapping.js'
import { createUnresolvedClassReference } from './unresolved-class.js'

export function extractClassBinding(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
  classBindingScope?: ClassBindingScope,
): readonly ClassReference[] {
  if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
    return []
  }

  const { attribute, correlation } = resolution
  const { binding, expression } = correlation
  const target = identifyClassBindingTarget(binding)

  if (target !== 'class-value' && target !== 'class-attribute' && target !== 'ng-class') {
    return []
  }

  interface ReferenceInterpretation {
    readonly whitespaceMode: ClassWhitespaceMode
    readonly allowCollections: boolean
  }

  const interpretations: readonly ReferenceInterpretation[] =
    target === 'class-value' && classBindingScope === 'unknown'
      ? [
          { whitespaceMode: 'css', allowCollections: true },
          { whitespaceMode: 'angular', allowCollections: false },
        ]
      : target === 'class-value' && classBindingScope === 'ng-class'
        ? [{ whitespaceMode: 'angular', allowCollections: false }]
        : [
            {
              whitespaceMode:
                target === 'ng-class' && classBindingScope !== undefined ? 'angular' : 'css',
              allowCollections: target !== 'class-attribute',
            },
          ]

  function unresolved(): readonly ClassReference[] {
    return [createUnresolvedClassReference(attribute, source, component)]
  }

  if (expression.ast instanceof EmptyExpr || attribute.value.trim().length === 0) {
    return unresolved()
  }

  const valueSource = createAttributeValueSource(attribute, source)

  if (valueSource === undefined) {
    return unresolved()
  }

  const alternatives = interpretations.map(({ whitespaceMode, allowCollections }) => {
    if (expression.ast instanceof Interpolation) {
      if (attribute.valueSpan === undefined) {
        return unresolved()
      }

      return (
        extractClassInterpolation(
          expression.ast,
          valueSource,
          attribute.valueSpan,
          component,
          whitespaceMode,
        ) ?? unresolved()
      )
    }

    return (
      extractClassExpression(
        expression.ast,
        valueSource,
        component,
        allowCollections,
        whitespaceMode,
      ) ?? unresolved()
    )
  })

  return alternatives.length === 1
    ? (alternatives[0] ?? [])
    : mergeAlternativeClassReferences(alternatives)
}

interface InterceptedClassBindingContext {
  readonly staticPrefix: string | null | undefined
}

export function analyzeClassBindingContribution(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  interception?: InterceptedClassBindingContext,
): ClassContribution | undefined {
  if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
    return undefined
  }

  const { attribute, correlation } = resolution
  const { binding, expression } = correlation
  const target = identifyClassBindingTarget(binding)

  if (target !== 'class-value' && target !== 'ng-class') {
    return undefined
  }

  if (expression.ast instanceof EmptyExpr || attribute.value.trim().length === 0) {
    return { operations: new Map(), complete: false }
  }

  const valueSource = createAttributeValueSource(attribute, source)

  if (valueSource === undefined) {
    return { operations: new Map(), complete: false }
  }

  if (expression.ast instanceof Interpolation) {
    if (attribute.valueSpan === undefined) {
      return { operations: new Map(), complete: false }
    }

    const fragments = extractInterpolationFragments(
      expression.ast,
      valueSource,
      attribute.valueSpan,
    )

    if (fragments === undefined) {
      return { operations: new Map(), complete: false }
    }

    if (target === 'class-value' && interception !== undefined) {
      if (interception.staticPrefix === undefined) {
        return { operations: new Map(), complete: false }
      }

      return prependNgClassStringContribution(
        interception.staticPrefix ?? '',
        analyzeNgClassInterpolationContribution(fragments),
      )
    }

    return target === 'ng-class'
      ? analyzeNgClassInterpolationContribution(fragments)
      : contributionFromEvidence(analyzeClassInterpolationEvidence(fragments))
  }

  if (target === 'class-value' && interception !== undefined) {
    if (interception.staticPrefix === undefined) {
      return { operations: new Map(), complete: false }
    }

    return analyzeInterceptedClassExpression(expression.ast, valueSource, interception.staticPrefix)
  }

  return analyzeClassExpression(
    expression.ast,
    valueSource,
    undefined,
    true,
    target === 'ng-class' ? 'ng-class' : 'native',
  ).contribution
}

export function analyzeClassAttributeReplacement(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
): MarkupClassEvidence | undefined {
  if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
    return undefined
  }

  const { attribute, correlation } = resolution
  const { binding, expression } = correlation

  if (identifyClassBindingTarget(binding) !== 'class-attribute') {
    return undefined
  }

  if (expression.ast instanceof EmptyExpr || attribute.value.trim().length === 0) {
    return createClassEvidence([], [], false)
  }

  const valueSource = createAttributeValueSource(attribute, source)

  if (valueSource === undefined) {
    return createClassEvidence([], [], false)
  }

  if (expression.ast instanceof Interpolation) {
    if (attribute.valueSpan === undefined) {
      return createClassEvidence([], [], false)
    }

    const fragments = extractInterpolationFragments(
      expression.ast,
      valueSource,
      attribute.valueSpan,
    )

    return fragments === undefined
      ? createClassEvidence([], [], false)
      : analyzeClassInterpolationEvidence(fragments)
  }

  const value = readInterpolationString(expression.ast, valueSource)

  return value === undefined
    ? createClassEvidence([], [], false)
    : createClassEvidence([value], [], true)
}
