import { EmptyExpr, Interpolation } from '@angular/compiler'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { createAttributeValueSource } from './attribute-value-mapping.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import { extractClassExpression } from './class-expression.js'
import { extractClassInterpolation } from './class-interpolation.js'
import type { AngularTemplateSource } from './template-source-mapping.js'
import { createUnresolvedClassReference } from './unresolved-class.js'

export function extractClassBinding(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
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

  if (expression.ast instanceof Interpolation) {
    if (attribute.valueSpan === undefined) {
      return unresolved()
    }

    return (
      extractClassInterpolation(expression.ast, valueSource, attribute.valueSpan, component) ??
      unresolved()
    )
  }

  return (
    extractClassExpression(expression.ast, valueSource, component, target !== 'class-attribute') ??
    unresolved()
  )
}
