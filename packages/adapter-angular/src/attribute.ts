import type { Attribute } from '@angular/compiler'
import type { MarkupAttribute, MarkupDynamicAttribute } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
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
  attribute: Attribute,
  source: AngularTemplateSource,
): MarkupDynamicAttribute | undefined {
  const { sourceSpan, keySpan, valueSpan } = attribute

  if (!keySpan || !valueSpan) {
    return undefined
  }

  const authoredName = source.read(keySpan.start.offset, keySpan.end.offset)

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
        const attribute = normalizeDynamicAttribute(resolution.attribute, source)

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
