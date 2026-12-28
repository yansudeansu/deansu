export { createExclusionMatcher } from './exclusions.js'
export type { ResourceConfiguration } from './project-configuration.js'
export type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'
export {
  defaultMaxFileBytes,
  loadSourceDocument,
  validateMaxFileBytes,
  type SourceLoadResult,
} from './source-loader.js'
export {
  discoverProject,
  type ProjectDiscoveryOptions,
  type ProjectDiscoveryResult,
} from './discovery.js'
export {
  createFilesystemDocumentProvider,
  type FilesystemDocumentSnapshot,
} from './filesystem-document-provider.js'
export { createFilesystemResourceResolver } from './filesystem-resource-resolution.js'
export {
  createFilesystemResourceAcquisition,
  type FilesystemResourceAcquisition,
  type FilesystemResourceAcquisitionOptions,
} from './resource-acquisition.js'
