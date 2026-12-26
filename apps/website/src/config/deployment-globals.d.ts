import type { DeploymentEnvironment } from './deployment-environment.js'

declare global {
  const __DEANSU_DEPLOYMENT_ENVIRONMENT__: DeploymentEnvironment
}
