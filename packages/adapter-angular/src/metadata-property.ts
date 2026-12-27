import type { ObjectExpression, ObjectMethod, ObjectProperty, SpreadElement } from '@babel/types'

type MetadataEntry = ObjectProperty | ObjectMethod | SpreadElement

type MetadataPropertyResolution =
  | {
      readonly status: 'absent'
    }
  | {
      readonly status: 'resolved'
      readonly property: ObjectProperty
    }
  | {
      readonly status: 'unresolved'
      readonly reason: 'duplicate' | 'unknown-assignment' | 'unsupported-property'
      readonly entries: readonly MetadataEntry[]
    }

function getPropertyName(property: ObjectProperty | ObjectMethod): string | undefined {
  const { key, computed } = property

  if (!computed && key.type === 'Identifier') {
    return key.name
  }

  if (key.type === 'StringLiteral') {
    return key.value
  }

  if (key.type === 'NumericLiteral') {
    return String(key.value)
  }

  if (key.type === 'BigIntLiteral') {
    return String(BigInt(key.value))
  }

  return undefined
}

export function resolveMetadataProperty(
  metadata: ObjectExpression,
  name: string,
): MetadataPropertyResolution {
  const matches: (ObjectProperty | ObjectMethod)[] = []
  const unknownAssignments: MetadataEntry[] = []

  for (const entry of metadata.properties) {
    if (entry.type === 'SpreadElement') {
      unknownAssignments.push(entry)
      continue
    }

    const propertyName = getPropertyName(entry)

    if (propertyName === undefined) {
      unknownAssignments.push(entry)
      continue
    }

    if (propertyName !== name) {
      continue
    }

    matches.push(entry)
    unknownAssignments.length = 0
  }

  if (matches.length > 1) {
    return {
      status: 'unresolved',
      reason: 'duplicate',
      entries: matches,
    }
  }

  const property = matches[0]

  if (unknownAssignments.length) {
    return {
      status: 'unresolved',
      reason: 'unknown-assignment',
      entries: property ? [property, ...unknownAssignments] : unknownAssignments,
    }
  }

  if (!property) {
    return { status: 'absent' }
  }

  if (property.type !== 'ObjectProperty') {
    return {
      status: 'unresolved',
      reason: 'unsupported-property',
      entries: [property],
    }
  }

  return {
    status: 'resolved',
    property,
  }
}
