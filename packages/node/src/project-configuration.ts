import type { LanguageId } from '@deansu/contracts'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readBoundedTextFile } from './bounded-file-reader.js'
import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'

const configurationFileName = 'deansu.config.json'
const maxConfigurationBytes = 1024 * 1024

export interface DiscoveryConfiguration {
  readonly respectGitignore?: boolean
  readonly include?: readonly string[]
  readonly exclude?: readonly string[]
  readonly languages?: readonly LanguageId[]
  readonly maxFileBytes?: number
}

export interface ResourceConfiguration {
  readonly workspace?: boolean
  readonly dependencies?: boolean
}

export interface ProjectConfiguration {
  readonly discovery?: DiscoveryConfiguration
  readonly resources?: ResourceConfiguration
}

type ConfigurationLoadResult =
  | {
      readonly kind: 'loaded'
      readonly configuration: ProjectConfiguration
    }
  | {
      readonly kind: 'invalid'
      readonly diagnostic: ProjectDiscoveryDiagnostic
    }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStringArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.every((entry: unknown) => typeof entry === 'string' && entry.trim().length > 0)
  )
}

function validateProperties(
  value: Record<string, unknown>,
  allowed: readonly string[],
  context: string,
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new Error(`Unknown configuration property: ${context}${key}`)
    }
  }
}

function parseDiscoveryConfiguration(discovery: unknown): DiscoveryConfiguration {
  if (!isRecord(discovery)) {
    throw new Error('discovery must be an object')
  }

  validateProperties(
    discovery,
    ['respectGitignore', 'include', 'exclude', 'languages', 'maxFileBytes'],
    'discovery.',
  )

  const { respectGitignore, include, exclude, languages, maxFileBytes } = discovery

  if (respectGitignore !== undefined && typeof respectGitignore !== 'boolean') {
    throw new Error('discovery.respectGitignore must be a boolean')
  }

  if (include !== undefined && !isStringArray(include)) {
    throw new Error('discovery.include must be an array of non-empty strings')
  }

  if (exclude !== undefined && !isStringArray(exclude)) {
    throw new Error('discovery.exclude must be an array of non-empty strings')
  }

  if (languages !== undefined && !isStringArray(languages)) {
    throw new Error('discovery.languages must be an array of non-empty strings')
  }

  if (
    maxFileBytes !== undefined &&
    (typeof maxFileBytes !== 'number' || !Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1)
  ) {
    throw new Error('discovery.maxFileBytes must be a positive safe integer')
  }

  return {
    ...(respectGitignore !== undefined ? { respectGitignore } : {}),
    ...(include !== undefined ? { include } : {}),
    ...(exclude !== undefined ? { exclude } : {}),
    ...(languages !== undefined ? { languages } : {}),
    ...(maxFileBytes !== undefined ? { maxFileBytes } : {}),
  }
}

function parseResourceConfiguration(resources: unknown): ResourceConfiguration {
  if (!isRecord(resources)) {
    throw new Error('resources must be an object')
  }

  validateProperties(resources, ['workspace', 'dependencies'], 'resources.')

  const { workspace, dependencies } = resources

  if (workspace !== undefined && typeof workspace !== 'boolean') {
    throw new Error('resources.workspace must be a boolean')
  }

  if (dependencies !== undefined && typeof dependencies !== 'boolean') {
    throw new Error('resources.dependencies must be a boolean')
  }

  return {
    ...(workspace !== undefined ? { workspace } : {}),
    ...(dependencies !== undefined ? { dependencies } : {}),
  }
}

function parseConfiguration(content: string): ProjectConfiguration {
  const value: unknown = JSON.parse(content)

  if (!isRecord(value)) {
    throw new Error('Project configuration must be an object')
  }

  validateProperties(value, ['discovery', 'resources'], '')

  return {
    ...('discovery' in value ? { discovery: parseDiscoveryConfiguration(value.discovery) } : {}),
    ...('resources' in value ? { resources: parseResourceConfiguration(value.resources) } : {}),
  }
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
      configuration: parseConfiguration(result.content),
    }
  } catch (error) {
    return invalid(error instanceof Error ? error.message : 'Invalid project configuration')
  }
}
