import type { StyleDeclaration } from '@deansu/contracts'
import { getAffectedProperties, hasCompleteAffectedPropertyCoverage } from './property-overlap.js'
import type { ContextualPropertyRanking } from './contextual-declaration-priority.js'

export type PropertyContributionStatus = 'leading' | 'overridden' | 'excluded' | 'unresolved'

export type DeclarationContributionStatus =
  'leading' | 'overridden' | 'partially-overridden' | 'excluded' | 'unresolved'

export type PropertyContributionLimitation =
  | 'missing-ranking'
  | 'duplicate-ranking'
  | 'mixed-contexts'
  | 'unresolved-ranking'
  | 'unresolved-declaration'

export interface PropertyContribution {
  readonly property: string
  readonly status: PropertyContributionStatus
  readonly limitation?: PropertyContributionLimitation
  readonly rankings: readonly ContextualPropertyRanking[]
}

export interface DeclarationContribution {
  readonly declarationKey: string
  readonly status: DeclarationContributionStatus
  readonly coverageComplete: boolean
  readonly rankings: readonly ContextualPropertyRanking[]
  readonly properties: readonly PropertyContribution[]
}

/**
 * Summarizes one declaration occurrence across its affected properties.
 *
 * Affected properties and coverage are derived from the shared catalog.
 * Missing rankings, incomplete coverage, and mixed markup contexts cannot
 * establish declaration-wide exclusion or override.
 */
export function evaluateDeclarationContribution(
  declarationKey: string,
  declaration: StyleDeclaration,
  rankings: readonly ContextualPropertyRanking[],
): DeclarationContribution {
  const affectedProperties = getAffectedProperties(declaration)
  const complete = hasCompleteAffectedPropertyCoverage(declaration)
  const contexts = new Set<string>()
  const rankingsByProperty = new Map<string, ContextualPropertyRanking[]>()

  for (const ranking of rankings) {
    contexts.add(JSON.stringify([ranking.contextKey, ranking.targetKey]))

    const matches = rankingsByProperty.get(ranking.property)

    if (matches) {
      matches.push(ranking)
    } else {
      rankingsByProperty.set(ranking.property, [ranking])
    }
  }

  const properties = [...new Set(affectedProperties)].map((property): PropertyContribution => {
    const matches = rankingsByProperty.get(property) ?? []
    const ranking = matches.length === 1 ? matches[0] : undefined
    let status: PropertyContributionStatus = 'unresolved'
    let limitation: PropertyContributionLimitation | undefined

    if (contexts.size > 1) {
      limitation = 'mixed-contexts'
    } else if (matches.length === 0) {
      limitation = 'missing-ranking'
    } else if (matches.length > 1) {
      limitation = 'duplicate-ranking'
    } else if (ranking?.status !== 'established' && ranking?.status !== 'empty') {
      limitation = 'unresolved-ranking'
    } else {
      if (ranking.leading?.key === declarationKey) {
        status = 'leading'
      } else if (ranking.lowerPriority.some(({ candidate }) => candidate.key === declarationKey)) {
        status = 'overridden'
      } else if (
        ranking.excluded.some((candidate) => candidate.key === declarationKey) &&
        !ranking.conditional.some((candidate) => candidate.key === declarationKey) &&
        !ranking.uncertain.some((candidate) => candidate.key === declarationKey) &&
        !ranking.unsupported.some((candidate) => candidate.key === declarationKey)
      ) {
        status = 'excluded'
      } else {
        limitation = 'unresolved-declaration'
      }
    }

    return Object.freeze({
      property,
      status,
      ...(limitation === undefined ? {} : { limitation }),
      rankings: Object.freeze(matches),
    })
  })

  const statuses = new Set(properties.map(({ status }) => status))

  let status: DeclarationContributionStatus = 'unresolved'

  if (complete && contexts.size === 1 && !statuses.has('unresolved')) {
    if (statuses.size === 1) {
      status = properties[0]?.status ?? 'unresolved'
    } else if (statuses.size === 2 && statuses.has('leading') && statuses.has('overridden')) {
      status = 'partially-overridden'
    }
  }

  return Object.freeze({
    declarationKey,
    status,
    coverageComplete: complete,
    rankings: Object.freeze([...rankings]),
    properties: Object.freeze(properties),
  })
}
