import type { MarkupClassEvidence } from '@deansu/contracts'
import type { ClassContribution, ClassOperation } from './class-contribution.js'

/**
 * Resolves native toggle writes against authored static fallback.
 * Directive contributions do not participate in native styling precedence.
 * An absent toggle is distinct from a toggle with a deferred value.
 */
export function resolveNativeToggleWrites(
  baseline: MarkupClassEvidence,
  toggles: readonly ClassContribution[],
): ClassContribution {
  const established = new Set(baseline.established)
  const possible = new Set(baseline.possible)
  const operations = new Map<string, readonly ClassOperation[]>()
  let complete = toggles.every((toggle) => toggle.complete)

  for (const toggle of toggles) {
    for (const [name, values] of toggle.operations) {
      const resolved = new Set<ClassOperation>()

      for (const value of values) {
        if (value !== 'defer') {
          resolved.add(value)
        } else if (established.has(name)) {
          resolved.add('enable')
        } else if (possible.has(name) || !baseline.complete) {
          resolved.add('enable')
          resolved.add('disable')
        } else {
          resolved.add('disable')
        }
      }

      const previous = operations.get(name)

      if (previous !== undefined) {
        complete = false

        for (const value of previous) {
          resolved.add(value)
        }
      }

      operations.set(name, [...resolved])
    }
  }

  return { operations, complete }
}
