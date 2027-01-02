import {
  configurationFileName,
  maxConfigurationBytes,
  parseProjectConfiguration,
  type ProjectConfiguration,
} from '@deansu/core'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readBoundedTextFile } from './bounded-file-reader.js'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'

export type {
  DiscoveryConfiguration,
  ResourceConfiguration,
  ProjectConfiguration,
} from '@deansu/core'

type ConfigurationLoadResult =
  | {
      readonly kind: 'loaded'
      readonly configuration: ProjectConfiguration
    }
  | {
      readonly kind: 'invalid'
      readonly diagnostic: ProjectDiscoveryDiagnostic
    }

export async function loadProjectConfiguration(rootPath: string): Promise<ConfigurationLoadResult> {
  const filePath = join(rootPath, configurationFileName)
  const uri = pathToFileURL(filePath).href

  function invalid(message: string): ConfigurationLoadResult {
    return {
      kind: 'invalid',
      diagnostic: {
        uri,
        code: 'node-invalid-configuration',
        message,
        severity: 'error',
        source: 'node',
      },
    }
  }

  const result = await readBoundedTextFile(filePath, maxConfigurationBytes)

  if (result.kind === 'missing') {
    return { kind: 'loaded', configuration: {} }
  }

  if (result.kind !== 'loaded') {
    return invalid(`Unable to load project configuration: ${result.kind}`)
  }

  try {
    return {
      kind: 'loaded',
      configuration: parseProjectConfiguration(result.content),
    }
  } catch (error) {
    return invalid(error instanceof Error ? error.message : 'Invalid project configuration')
  }
}
