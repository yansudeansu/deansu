import type { ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { identifyAuthoredClassTarget } from './authored-class-target.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import type { AngularTemplateSource } from './template-source-mapping.js'
import { createUnresolvedClassReference } from './unresolved-class.js'

export function extractUnresolvedClassBinding(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
): readonly ClassReference[] {
  if (resolution.status !== 'dynamic') {
    return []
  }

  const { attribute, kind, correlation } = resolution
  const target = identifyAuthoredClassTarget(attribute.name, kind)

  if (target === undefined) {
    return []
  }

  if (
    target !== 'unsupported' &&
    correlation.status === 'resolved' &&
    identifyClassBindingTarget(correlation.binding) === target
  ) {
    return []
  }

  return [
    createUnresolvedClassReference(
      attribute,
      source,
      component,
      target === 'class-toggle' || target === 'unsupported',
    ),
  ]
}
