import type { LanguageId } from '@deansu/contracts'

/** Conventional project configuration filename. */
export const configurationFileName = 'deansu.config.json'

/** Maximum supported configuration size in UTF-8 bytes. */
export const maxConfigurationBytes = 1024 * 1024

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

/**
 * Parses declarative discovery and resource configuration without
 * filesystem access or execution.
 */
export function parseProjectConfiguration(content: string): ProjectConfiguration {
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
