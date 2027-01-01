import {
  resolveClassContributions,
  type ClassContribution,
  type ClassOperation,
  type RawClassContribution,
} from './class-contribution.js'

/**
 * Resolves initial and directive contributions using exact raw keys.
 * Distinct keys may affect the same class token and must remain separate
 * until token-level overlap has been evaluated.
 */
export function resolveNgClassRawKeys(
  initial: ClassContribution,
  directive: ClassContribution,
): RawClassContribution {
  const unknown: RawClassContribution = {
    operations: new Map(),
    complete: false,
  }

  return resolveClassContributions(initial.rawKeys ?? unknown, directive.rawKeys ?? unknown)
}

export interface NgClassTokenContribution {
  readonly rawKey: string
  readonly operations: readonly ClassOperation[]
}

/**
 * Indexes the class tokens affected by each exact directive key.
 * Repeated tokens within one key do not create independent contributions.
 */
export function indexNgClassTokens(
  contribution: RawClassContribution,
): ReadonlyMap<string, readonly NgClassTokenContribution[]> {
  const tokens = new Map<string, NgClassTokenContribution[]>()

  for (const [rawKey, operations] of contribution.operations) {
    const names = new Set(rawKey.trim().split(/\s+/u))

    for (const name of names) {
      if (name.length === 0) {
        continue
      }

      const entry = { rawKey, operations }
      const existing = tokens.get(name)

      if (existing === undefined) {
        tokens.set(name, [entry])
      } else {
        existing.push(entry)
      }
    }
  }

  return tokens
}
