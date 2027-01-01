import { BindingType, type Attribute } from '@angular/compiler'
import { classifyAttributeSyntax, type AngularAttributeKind } from './attribute-kind.js'
import { correlateBinding, type BindingCorrelationResult } from './binding-correlation.js'
import type { AngularAttributeBindingIndex } from './binding-index.js'

type ExcludedAttributeKind = Extract<
  AngularAttributeKind,
  'event' | 'reference' | 'variable' | 'structural' | 'animation' | 'internationalization'
>

export type AngularAttributeResolution =
  | {
      readonly status: 'static'
      readonly attribute: Attribute
    }
  | {
      readonly status: 'dynamic'
      readonly attribute: Attribute
      readonly kind: AngularAttributeKind
      readonly correlation: BindingCorrelationResult
    }
  | {
      readonly status: 'excluded'
      readonly attribute: Attribute
      readonly reason: ExcludedAttributeKind
    }

export function resolveAttribute(
  attribute: Attribute,
  index: AngularAttributeBindingIndex,
  nonBindable: boolean,
): AngularAttributeResolution {
  if (nonBindable) {
    return {
      status: 'static',
      attribute,
    }
  }

  const kind = classifyAttributeSyntax(attribute.name, attribute.value)

  switch (kind) {
    case 'event':
    case 'reference':
    case 'variable':
    case 'structural':
    case 'animation':
    case 'internationalization':
      return {
        status: 'excluded',
        attribute,
        reason: kind,
      }
  }

  const correlation = correlateBinding(attribute, index)

  if (
    correlation.status === 'resolved' &&
    (correlation.binding.type === BindingType.LegacyAnimation ||
      correlation.binding.type === BindingType.Animation)
  ) {
    return {
      status: 'excluded',
      attribute,
      reason: 'animation',
    }
  }

  if (kind === 'static' && correlation.status === 'missing') {
    return {
      status: 'static',
      attribute,
    }
  }

  return {
    status: 'dynamic',
    attribute,
    kind,
    correlation,
  }
}
