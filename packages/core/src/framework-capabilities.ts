import type { FrameworkAdapter, FrameworkCapabilities } from '@deansu/contracts'

/**
 * Resolves framework-owned capabilities without confusing the registered
 * adapter identity with the provenance of an individual finding.
 */
export function resolveFrameworkCapabilities(
  adapter: FrameworkAdapter,
  frameworkId?: string,
): FrameworkCapabilities | undefined {
  if (adapter.getFrameworkCapabilities) {
    return frameworkId === undefined ? undefined : adapter.getFrameworkCapabilities(frameworkId)
  }

  return frameworkId === undefined || frameworkId === adapter.id ? adapter : undefined
}
