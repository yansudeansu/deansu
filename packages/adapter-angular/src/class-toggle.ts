import { EmptyExpr } from '@angular/compiler'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { extractClassBindingName } from './class-binding-name.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import { classifyClassOperations, type ClassContribution } from './class-contribution.js'
import { classifyExpressionTruthiness } from './expression-truthiness.js'
import type { AngularTemplateSource } from './template-source-mapping.js'
import { createUnresolvedClassReference } from './unresolved-class.js'

export function extractClassToggle(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
): readonly ClassReference[] {
  if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
    return []
  }

  const { attribute, correlation } = resolution
  const { binding, expression } = correlation

  if (identifyClassBindingTarget(binding) !== 'class-toggle') {
    return []
  }

  const name = extractClassBindingName(attribute, binding, source)

  if (
    name === undefined ||
    expression.ast instanceof EmptyExpr ||
    attribute.value.trim().length === 0
  ) {
    return [createUnresolvedClassReference(attribute, source, component, true)]
  }

  const truthiness = classifyExpressionTruthiness(expression.ast)

  if (truthiness === 'falsy') {
    return []
  }

  return [
    {
      kind: truthiness === 'truthy' ? 'static' : 'possible',
      name: name.name,
      location: name.location,
      ...(component === undefined ? {} : { component }),
    },
  ]
}

export function analyzeClassToggleContribution(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
): ClassContribution | undefined {
  if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
    return undefined
  }

  const { attribute, correlation } = resolution
  const { binding, expression } = correlation

  if (identifyClassBindingTarget(binding) !== 'class-toggle') {
    return undefined
  }

  const name = extractClassBindingName(attribute, binding, source)

  if (
    name === undefined ||
    expression.ast instanceof EmptyExpr ||
    attribute.value.trim().length === 0
  ) {
    return { operations: new Map(), complete: false }
  }

  return {
    operations: new Map([[name.name, classifyClassOperations(expression.ast, 'native')]]),
    complete: true,
  }
}
