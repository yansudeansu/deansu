import { describe, expect, it } from 'vitest'
import {
  isIndexableDeployment,
  resolveDeploymentEnvironment,
} from '../src/config/deployment-environment.js'
import type {
  DeploymentEnvironment,
  DeploymentEnvironmentOptions,
} from '../src/config/deployment-environment.js'

describe('resolveDeploymentEnvironment', () => {
  const cases: readonly {
    readonly name: string
    readonly options: DeploymentEnvironmentOptions
    readonly expected: DeploymentEnvironment
  }[] = [
    {
      name: 'production deployment from master',
      options: {
        vercelEnvironment: 'production',
        gitBranch: 'master',
        isDevServer: false,
      },
      expected: 'production',
    },
    {
      name: 'preview deployment from develop',
      options: {
        vercelEnvironment: 'preview',
        gitBranch: 'develop',
        isDevServer: false,
      },
      expected: 'development',
    },
    {
      name: 'preview deployment from a feature branch',
      options: {
        vercelEnvironment: 'preview',
        gitBranch: 'feat/example',
        isDevServer: false,
      },
      expected: 'preview',
    },
    {
      name: 'preview deployment from master',
      options: {
        vercelEnvironment: 'preview',
        gitBranch: 'master',
        isDevServer: false,
      },
      expected: 'preview',
    },
    {
      name: 'production environment from an unexpected branch',
      options: {
        vercelEnvironment: 'production',
        gitBranch: 'develop',
        isDevServer: false,
      },
      expected: 'preview',
    },
    {
      name: 'production environment without branch metadata',
      options: {
        vercelEnvironment: 'production',
        isDevServer: false,
      },
      expected: 'preview',
    },
    {
      name: 'Vercel development environment',
      options: {
        vercelEnvironment: 'development',
        isDevServer: false,
      },
      expected: 'development',
    },
    {
      name: 'local development server',
      options: {
        isDevServer: true,
      },
      expected: 'development',
    },
    {
      name: 'local development server with production metadata',
      options: {
        vercelEnvironment: 'production',
        gitBranch: 'master',
        isDevServer: true,
      },
      expected: 'development',
    },
    {
      name: 'local production build',
      options: {
        isDevServer: false,
      },
      expected: 'preview',
    },
    {
      name: 'unknown deployment environment',
      options: {
        vercelEnvironment: 'unknown',
        gitBranch: 'master',
        isDevServer: false,
      },
      expected: 'preview',
    },
  ]

  it.each(cases)('classifies $name', ({ options, expected }) => {
    expect(resolveDeploymentEnvironment(options)).toBe(expected)
  })
})

describe('isIndexableDeployment', () => {
  it('allows indexing of production deployments', () => {
    expect(isIndexableDeployment('production')).toBe(true)
  })

  it('discourages indexing of development deployments', () => {
    expect(isIndexableDeployment('development')).toBe(false)
  })

  it('discourages indexing of preview deployments', () => {
    expect(isIndexableDeployment('preview')).toBe(false)
  })
})
