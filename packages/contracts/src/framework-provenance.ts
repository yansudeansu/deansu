/**
 * Identifies the framework responsible for interpreting an authored finding.
 *
 * This identity is independent of the adapter registered for the source
 * document. Shared script findings need not have a framework identity.
 */
export interface FrameworkProvenance {
  readonly frameworkId?: string
}
