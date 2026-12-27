import {
  discoverProject as discoverNodeProject,
  type ProjectDiscoveryOptions as NodeProjectDiscoveryOptions,
  type ProjectDiscoveryResult,
} from '@deansu/node'
import { toCliDiscoveryDiagnostic } from './discovery-diagnostic.js'
import { getSourceLanguageId } from './source-language.js'

export type { ProjectDiscoveryResult } from '@deansu/node'

export type ProjectDiscoveryOptions = Omit<NodeProjectDiscoveryOptions, 'selectLanguageId'>

export async function discoverProject(
  directory: string,
  options: ProjectDiscoveryOptions = {},
): Promise<ProjectDiscoveryResult> {
  const result = await discoverNodeProject(directory, {
    ...options,
    selectLanguageId: getSourceLanguageId,
  })

  return {
    ...result,
    diagnostics: result.diagnostics.map(toCliDiscoveryDiagnostic),
  }
}
