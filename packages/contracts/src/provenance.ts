import type { SourceLocation } from './source.js'

/**
 * Describes how a style originated.
 */
export type StyleProvenance =
  | {
      readonly kind: 'authored'
    }
  | {
      readonly kind: 'generated'
      readonly generator?: string
      readonly originalLocations: readonly SourceLocation[]
    }
  | {
      readonly kind: 'unknown'
    }
