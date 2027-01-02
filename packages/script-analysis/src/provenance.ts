import type { FrameworkProvenance } from '@deansu/contracts'

/**
 * Attributes framework-owned findings without changing authored evidence
 * or collapsing independent interpretations.
 */
export function attributeFrameworkFindings<T extends object>(
  frameworkId: string,
  findings: readonly T[],
): readonly (T & FrameworkProvenance)[]
export function attributeFrameworkFindings<T extends object>(
  frameworkId: string,
  findings: readonly T[] | undefined,
): readonly (T & FrameworkProvenance)[] | undefined
export function attributeFrameworkFindings<T extends object>(
  frameworkId: string,
  findings: readonly T[] | undefined,
): readonly (T & FrameworkProvenance)[] | undefined {
  return findings?.map((finding) => ({
    ...finding,
    frameworkId,
  }))
}
