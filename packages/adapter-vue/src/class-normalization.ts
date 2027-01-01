import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'

export function normalizeClassString(value: string): string {
  return value.trim()
}

export function normalizeClassArray(values: readonly string[]): string {
  return values
    .map(normalizeClassString)
    .filter((value) => value.length > 0)
    .join(' ')
    .trim()
}

export function normalizeClassObjectKeys(keys: readonly string[]): string {
  return keys.join(' ').trim()
}

export function normalizedClassEvidence(value: string): MarkupClassEvidence {
  return createClassEvidence([normalizeClassString(value)], [], true)
}
