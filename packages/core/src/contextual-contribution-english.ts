import { describeCandidate, describeDeclaration } from './contextual-declaration-english.js'
import type {
  ExplanationCandidateContextParameters,
  ExplanationContributionParameters,
} from './contextual-explanation-parameters.js'
import type { ContextualExplanationReason } from './contextual-explanation-reason.js'

type PropertyRelationshipReason = Extract<
  ContextualExplanationReason,
  { family: 'property-relationship' }
>['code']

type ContributionReason = Extract<ContextualExplanationReason, { family: 'contribution' }>['code']

type PropertyContributionLimitation = NonNullable<
  ExplanationContributionParameters['properties'][number]['limitation']
>

const contributionLimitationDescriptions = {
  'missing-ranking': 'a property ranking is unavailable',
  'duplicate-ranking': 'multiple rankings exist for the same property',
  'mixed-contexts': 'the supplied rankings belong to different element contexts',
  'unresolved-ranking': 'a property ranking remains unresolved',
  'unresolved-declaration':
    'the declaration has no established contribution in its property ranking',
} satisfies Record<PropertyContributionLimitation, string>

/**
 * Explains the relationship between an authored declaration
 * and the property being evaluated.
 */
export function formatContextualPropertyRelationshipEnglish(
  reason: PropertyRelationshipReason,
  parameters: ExplanationCandidateContextParameters,
): string {
  const candidate = describeCandidate(parameters.candidate)
  const property = `"${parameters.property}"`

  switch (reason) {
    case 'direct':
      return `${candidate} directly declares ${property}.`

    case 'shorthand':
      return `${candidate} is a shorthand declaration that includes ${property}.`

    case 'overlapping':
      return `${candidate} may affect ${property} through an overlapping property relationship.`
  }
}

/**
 * Explains the recorded contribution of a declaration without
 * independently determining its affected properties or priority.
 */
export function formatContextualContributionEnglish(
  reason: ContributionReason,
  parameters: ExplanationContributionParameters,
): string {
  const declaration = describeDeclaration(parameters.declaration)

  switch (reason) {
    case 'leading':
      return `${declaration} is the leading declaration for all its affected properties.`

    case 'overridden':
      return `${declaration} is overridden for all its affected properties.`

    case 'excluded':
      return `${declaration} is excluded from the cascade ranking for all its affected properties.`

    case 'partially-overridden': {
      const leading = parameters.properties
        .filter(({ status }) => status === 'leading')
        .map(({ property }) => `"${property}"`)

      const overridden = parameters.properties
        .filter(({ status }) => status === 'overridden')
        .map(({ property }) => `"${property}"`)

      return `${declaration} remains leading for ${leading.join(', ')} but is overridden for ${overridden.join(', ')}.`
    }

    case 'unresolved': {
      const limitations = new Set<string>()

      if (!parameters.coverageComplete) {
        limitations.add('its affected property coverage is incomplete')
      }

      for (const { limitation } of parameters.properties) {
        if (limitation !== undefined) {
          limitations.add(contributionLimitationDescriptions[limitation])
        }
      }

      const explanation = limitations.size > 0 ? ` because ${[...limitations].join(' and ')}` : ''

      return `The complete contribution of ${declaration} cannot be established${explanation}.`
    }
  }
}
