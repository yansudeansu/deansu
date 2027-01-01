import { orderObjectProperties } from './object-property-order.js'
import type {
  InlineStyleDeclarationInput,
  InlineStyleProperty,
  UnresolvedInlineStyle,
} from '@deansu/contracts'

export type InlineObjectValue =
  | { readonly kind: 'value'; readonly value: string }
  | { readonly kind: 'empty' }
  | { readonly kind: 'unsupported' }

type AuthoredEntry = InlineStyleProperty | UnresolvedInlineStyle

/**
 * Normalizes supported DOM style object property names.
 * Framework-specific property acceptance remains with the adapter.
 */
export function normalizeDomStyleProperty(property: string): string | undefined {
  if (property.startsWith('--')) {
    return /^--[a-zA-Z0-9_-]+$/.test(property) ? property : undefined
  }

  if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(property)) {
    return undefined
  }

  if (/^[A-Z]/.test(property) && !/^(?:Webkit|Moz|O)[A-Z]/.test(property)) {
    return undefined
  }

  if (property === 'cssFloat') {
    return 'float'
  }

  const normalized = property.replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`)

  return /^ms[A-Z]/.test(property) ? `-${normalized}` : normalized
}

export interface InlineObjectInterpretation {
  readonly declarations: readonly InlineStyleDeclarationInput[]
  readonly unresolved: readonly AuthoredEntry[]
  readonly complete: boolean
}

/**
 * Interprets supported authored style object writes.
 *
 * Effective property ordering follows object insertion order,
 * while locations identify the effective authored writes.
 *
 * Unknown object contributions remain unresolved. Known
 * declarations in incomplete interpretations are not established
 * runtime assignments.
 */
export function interpretInlineObject(
  entries: readonly AuthoredEntry[],
  normalizeProperty: (property: string) => string | undefined,
  normalizeValue: (property: string, value: string | number | boolean | null) => InlineObjectValue,
): InlineObjectInterpretation {
  const properties = new Map<
    string,
    { readonly name: string; readonly entry: InlineStyleProperty }
  >()
  const unresolved: AuthoredEntry[] = []
  const emptyAssignments: InlineStyleProperty[] = []
  const normalizedProperties = new Set<string>()

  for (const entry of entries) {
    if (!('property' in entry)) {
      unresolved.push(entry)
      continue
    }

    properties.set(entry.property, {
      name: entry.property,
      entry,
    })
  }

  const declarations: InlineStyleDeclarationInput[] = []

  for (const { entry } of orderObjectProperties(properties.values())) {
    if (entry.kind === 'unresolved') {
      unresolved.push(entry)
      continue
    }

    const property = normalizeProperty(entry.property)
    const value = normalizeValue(entry.property, entry.value)

    if (property === undefined || value.kind === 'unsupported') {
      unresolved.push(entry)
      continue
    }

    // Different authored property names may address the same
    // normalized CSS property. Preserve the evidence without
    // assuming equivalent assignment semantics.
    if (normalizedProperties.has(property)) {
      unresolved.push(entry)
    }

    normalizedProperties.add(property)

    if (value.kind === 'empty') {
      emptyAssignments.push(entry)
      continue
    }

    declarations.push({
      property,
      value: value.value,
      location: entry.location,
      propertyLocation: entry.propertyLocation,
      valueLocation: entry.valueLocation,
    })
  }

  // Empty assignments can clear related CSS properties.
  // Until those assignment interactions are supported, do not
  // establish completeness alongside other effective declarations.
  if (declarations.length > 0) {
    unresolved.push(...emptyAssignments)
  }

  return {
    declarations,
    unresolved,
    complete: unresolved.length === 0,
  }
}
