import type { SourceLocation } from './source.js'
import type { StyleProvenance } from './provenance.js'

/**
 * An individual CSS property declaration.
 */
export interface StyleDeclaration {
  readonly property: string
  readonly value: string
  readonly important: boolean
  readonly location: SourceLocation
  readonly propertyLocation?: SourceLocation
  readonly valueLocation?: SourceLocation
  readonly provenance: StyleProvenance
}
