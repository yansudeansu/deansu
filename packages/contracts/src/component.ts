import type { FrameworkProvenance } from './framework-provenance.js'
import type { AnalysisEvidence } from './evidence.js'
import type { SourceLocation } from './source.js'

/**
 * A statically recognizable source-level component declaration.
 *
 * Does not establish that the component is instantiated or rendered.
 */
export interface ComponentDeclaration extends FrameworkProvenance {
  readonly name?: string
  readonly location: SourceLocation
  readonly nameLocation?: SourceLocation
  readonly evidence: AnalysisEvidence
}

/**
 * An authored reference to a potential component.
 *
 * The referenced declaration and runtime component hierarchy
 * are not established by this finding.
 */
export interface ComponentReference extends FrameworkProvenance {
  readonly name: string
  readonly location: SourceLocation
  readonly nameLocation: SourceLocation
  readonly component?: SourceLocation
  readonly evidence: AnalysisEvidence
}
