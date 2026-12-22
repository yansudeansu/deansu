import type { SourceLocation } from './source.js'

/**
 * A condition controlling the applicability of a style.
 */
export interface StyleCondition {
  readonly kind: 'media' | 'supports' | 'container' | 'other'
  readonly text: string
  readonly location: SourceLocation

  /**
   * A known required media type.
   *
   * Undefined indicates that no exclusive media type is established.
   */
  readonly mediaType?: 'screen' | 'print'
}

/**
 * A boundary restricting where a style can apply.
 */
export type StyleScope =
  | {
      readonly kind: 'global'
    }
  | {
      readonly kind: 'component'
      readonly owner: SourceLocation
    }
  | {
      readonly kind: 'css-module'
      readonly moduleUri: string
    }
  | {
      readonly kind: 'css-scope'
      readonly text: string
      readonly location: SourceLocation
    }
  | {
      readonly kind: 'shadow-root'
      readonly owner?: SourceLocation
    }
  | {
      readonly kind: 'unknown'
    }
