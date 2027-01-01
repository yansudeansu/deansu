import { normalizeDomStyleProperty, type InlineObjectValue } from '@deansu/adapter-utils'

/**
 * Vue accepts authored CSS names and camel-cased DOM property names.
 * Numeric values do not receive React's automatic length-unit conversion.
 */
export function normalizeVueStyleProperty(property: string): string | undefined {
  return /^-?[a-z][a-z0-9-]*$/.test(property) ? property : normalizeDomStyleProperty(property)
}

export function normalizeVueStyleValue(
  property: string,
  value: string | number | boolean | null,
): InlineObjectValue {
  if (value === null || value === '') {
    return { kind: 'empty' }
  }

  if (typeof value === 'boolean' || (typeof value === 'number' && !Number.isFinite(value))) {
    return { kind: 'unsupported' }
  }

  const serialized = String(value)
  const normalized = property.startsWith('--') ? serialized : serialized.trim()

  if (/[;{}!]/.test(normalized)) {
    return { kind: 'unsupported' }
  }

  return normalized.length === 0 ? { kind: 'empty' } : { kind: 'value', value: normalized }
}
