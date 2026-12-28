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

type ConfigurationLoadResult =
  | {
      readonly kind: 'loaded'
      readonly configuration: DiscoveryConfiguration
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

function parseConfiguration(content: string): DiscoveryConfiguration {
  const value: unknown = JSON.parse(content)

  if (!isRecord(value)) {
    throw new Error('Project configuration must be an object')
  }

  validateProperties(value, ['discovery'], '')

  if (!('discovery' in value)) {
    return {}
  }

  const discovery = value.discovery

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
