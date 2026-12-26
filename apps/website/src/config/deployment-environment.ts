export type DeploymentEnvironment = 'production' | 'development' | 'preview'

export interface DeploymentEnvironmentOptions {
  readonly vercelEnvironment?: string | undefined
  readonly gitBranch?: string | undefined
  readonly isDevServer: boolean
}

export function resolveDeploymentEnvironment(
  options: DeploymentEnvironmentOptions,
): DeploymentEnvironment {
  if (options.isDevServer || options.vercelEnvironment === 'development') {
    return 'development'
  }

  if (options.vercelEnvironment === 'production' && options.gitBranch === 'master') {
    return 'production'
  }

  if (options.vercelEnvironment === 'preview' && options.gitBranch === 'develop') {
    return 'development'
  }

  return 'preview'
}

export function isIndexableDeployment(environment: DeploymentEnvironment): boolean {
  return environment === 'production'
}
