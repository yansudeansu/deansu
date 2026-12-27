import type { ProjectDiscoveryDiagnostic } from '@deansu/node'

export type { ProjectDiscoveryDiagnostic } from '@deansu/node'

export function toCliDiscoveryDiagnostic(
  diagnostic: ProjectDiscoveryDiagnostic,
): ProjectDiscoveryDiagnostic {
  return {
    ...diagnostic,
    code: diagnostic.code.replace(/^node-/, 'cli-'),
    source: 'cli',
  }
}
