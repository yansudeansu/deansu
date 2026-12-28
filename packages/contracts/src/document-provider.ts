import type { SourceDocument } from './source.js'

/**
 * Read-only access to source documents available within an analysis project.
 *
 * Resource acquisition and document mutation remain the responsibility
 * of the consuming application.
 */
export interface DocumentProvider {
  readonly get: (uri: string) => SourceDocument | undefined
  readonly list: () => readonly SourceDocument[]

  /**
   * Reports whether a resource URI is excluded by the acquisition policy.
   * An excluded URI does not necessarily identify an existing resource.
   */
  readonly isExcluded?: (uri: string) => boolean
}
