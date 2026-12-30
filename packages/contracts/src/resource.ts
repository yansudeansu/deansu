import type { SourceLocation } from './source.js'

/**
 * Authored resource resolution semantics.
 *
 * Relative URLs must not fall back to module or package resolution.
 * Module references may use consumer-supported module resolution policies.
 * Neither mode authorizes resource access.
 */
export type ResourceResolutionMode = 'relative-url' | 'module'

/**
 * Authored evidence preventing supported resource resolution.
 *
 * A limitation must be respected before resource resolution or acquisition.
 * Its absence does not authorize resource access.
 */
export interface ResourceResolutionLimitation {
  readonly reason: string
  readonly location: SourceLocation
}
