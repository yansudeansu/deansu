import type { ResourceResolutionMode, SourceDocument } from '@deansu/contracts'
import type { ResourceSpecifierResolution } from './resource-resolution.js'

export type ResourceAcquisitionResult =
  | {
      readonly kind: 'acquired'
      readonly document: SourceDocument
    }
  | ResourceSpecifierResolution

/**
 * Requests an authored resource from a consumer-provided acquisition service.
 *
 * The consumer controls resource access, resolution policies and acquisition
 * limits. The analysis engine remains independent of the underlying environment.
 */
export type ResourceAcquirer = (
  importer: SourceDocument,
  specifier: string,
  mode?: ResourceResolutionMode,
) => Promise<ResourceAcquisitionResult>
