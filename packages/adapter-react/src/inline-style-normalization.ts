import { normalizeDomStyleProperty, type InlineObjectValue } from '@deansu/adapter-utils'

/**
 * Normalization of supported authored React DOM style properties.
 *
 * This does not evaluate JavaScript expressions or establish browser
 * acceptance, runtime style assignment or computed values.
 */

const unitlessProperties = new Set([
  'aspectRatio',
  'fillOpacity',
  'flex',
  'flexGrow',
  'flexShrink',
  'fontWeight',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnStart',
  'gridRow',
  'gridRowEnd',
  'gridRowStart',
  'lineHeight',
  'opacity',
  'order',
  'scale',
  'strokeOpacity',
  'zIndex',
  'zoom',
])

const lengthProperties = new Set([
  'borderRadius',
  'borderWidth',
  'bottom',
  'columnGap',
  'fontSize',
  'gap',
  'height',
  'left',
  'margin',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginTop',
  'maxHeight',
  'maxWidth',
  'minHeight',
  'minWidth',
  'padding',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingTop',
  'right',
  'rowGap',
  'top',
  'width',
])

export type ReactInlineStyleValue = InlineObjectValue

export function normalizeReactStyleProperty(property: string): string | undefined {
  return normalizeDomStyleProperty(property)
}

export function normalizeReactStyleValue(
  property: string,
  value: string | number | boolean | null,
): ReactInlineStyleValue {
  if (value === null || typeof value === 'boolean' || value === '') {
    return { kind: 'empty' }
  }

  if (typeof value === 'string') {
    const normalized = value.trim()

    // A React property assignment is not a CSS declaration list.
    // Preserve unsupported syntax instead of interpreting it as
    // additional declarations or stylesheet importance.
    if (/[;{}!]/.test(normalized)) {
      return { kind: 'unsupported' }
    }

    return normalized.length === 0 ? { kind: 'empty' } : { kind: 'value', value: normalized }
  }

  if (!Number.isFinite(value)) {
    return { kind: 'unsupported' }
  }

  if (property.startsWith('--') || value === 0 || unitlessProperties.has(property)) {
    return { kind: 'value', value: String(value) }
  }

  if (lengthProperties.has(property)) {
    return { kind: 'value', value: `${value}px` }
  }

  return { kind: 'unsupported' }
}
