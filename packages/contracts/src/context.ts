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
 * An authored limitation affecting stylesheet applicability
 * or interpretation.
 */
export interface StylesheetLimitation {
  readonly kind: 'disabled' | 'alternate' | 'inert' | 'unsupported'
  readonly reason: string
  readonly location: SourceLocation
}

/**
 * Authored evidence affecting stylesheet applicability.
 *
 * Does not establish runtime applicability or resource resolution.
 */
export interface StylesheetApplicability {
  readonly conditions: readonly StyleCondition[]
  readonly limitations: readonly StylesheetLimitation[]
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
