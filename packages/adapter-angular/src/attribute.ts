import type { Attribute } from '@angular/compiler'
import type { MarkupAttribute, MarkupDynamicAttribute } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { extractClassBindingName } from './class-binding-name.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import { classifyExpressionTruthiness } from './expression-truthiness.js'
import { normalizeAttributeName } from './name.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

interface AngularAttributes {
  readonly attributes: readonly MarkupAttribute[]
  readonly dynamicAttributes: readonly MarkupDynamicAttribute[]
}

function normalizeDynamicName(name: string): string {
  if (name.startsWith('[(') && name.endsWith(')]')) {
    return name.slice(2, -2)
  }

  if (name.startsWith('[') && name.endsWith(']')) {
    return name.slice(1, -1)
  }

  if (name.startsWith('bindon-')) {
    return name.slice('bindon-'.length)
  }

  if (name.startsWith('bind-')) {
    return name.slice('bind-'.length)
  }

  return name
}

function normalizeStaticAttribute(
  attribute: Attribute,
  source: AngularTemplateSource,
): MarkupAttribute {
  const { sourceSpan, keySpan, valueSpan } = attribute

  return {
    ...normalizeAttributeName(attribute.name),
    value: attribute.value,
    location: source.location(sourceSpan.start.offset, sourceSpan.end.offset),
    ...(keySpan
      ? {
          nameLocation: source.location(keySpan.start.offset, keySpan.end.offset),
        }
      : {}),
    ...(valueSpan
      ? {
          valueLocation: source.location(valueSpan.start.offset, valueSpan.end.offset),
        }
      : {}),
  }
}

function normalizeDynamicAttribute(
  resolution: Extract<AngularAttributeResolution, { status: 'dynamic' }>,
  source: AngularTemplateSource,
): MarkupDynamicAttribute | undefined {
  const { attribute, correlation } = resolution
  const { sourceSpan, keySpan, valueSpan } = attribute

  if (!keySpan || !valueSpan) {
    return undefined
  }

  const authoredName = source.read(keySpan.start.offset, keySpan.end.offset)

  if (
    correlation.status === 'resolved' &&
    identifyClassBindingTarget(correlation.binding) === 'class-toggle' &&
    attribute.value.trim().length > 0
  ) {
    const name = extractClassBindingName(attribute, correlation.binding, source)

    if (name !== undefined) {
      return {
        kind: 'class-toggle',
        name: name.name,
        truthiness: classifyExpressionTruthiness(correlation.expression.ast),
        expression: source.read(valueSpan.start.offset, valueSpan.end.offset),
        location: source.location(sourceSpan.start.offset, sourceSpan.end.offset),
        nameLocation: name.location,
        expressionLocation: source.location(valueSpan.start.offset, valueSpan.end.offset),
      }
    }
  }

  return {
    kind: 'expression',
    name: normalizeDynamicName(authoredName),
    expression: source.read(valueSpan.start.offset, valueSpan.end.offset),
    location: source.location(sourceSpan.start.offset, sourceSpan.end.offset),
    nameLocation: source.location(keySpan.start.offset, keySpan.end.offset),
    expressionLocation: source.location(valueSpan.start.offset, valueSpan.end.offset),
  }
}

export function normalizeAttributes(
  resolutions: readonly AngularAttributeResolution[],
  source: AngularTemplateSource,
): AngularAttributes {
  const attributes: MarkupAttribute[] = []
  const dynamicAttributes: MarkupDynamicAttribute[] = []

  for (const resolution of resolutions) {
    switch (resolution.status) {
      case 'static':
        attributes.push(normalizeStaticAttribute(resolution.attribute, source))
        break

      case 'dynamic': {
        const attribute = normalizeDynamicAttribute(resolution, source)

        if (attribute !== undefined) {
          dynamicAttributes.push(attribute)
        }

        break
      }

      case 'excluded':
        break
    }
  }

  return { attributes, dynamicAttributes }
}
