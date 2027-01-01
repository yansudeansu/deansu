import type { CustomPropertyRegistration } from '@deansu/contracts'
import { evaluateContextualStylesheetActivation } from './contextual-applicability.js'
import {
  interpretCustomPropertyRegistrationDescriptors,
  type CustomPropertyRegistrationDescriptorInterpretation,
} from './custom-property-registration-descriptors.js'
import type {
  ContextualStylesheetAssociation,
  ContextualStylesheetOccurrence,
} from './contextual-stylesheets.js'

export interface ContextualCustomPropertyRegistrationOptions {
  /**
   * Independently established unregistered property names
   * in the supplied analysis environment.
   */
  readonly unregisteredCustomProperties?: readonly string[]

  /**
   * Explicitly limits registration semantics to supplied authored
   * stylesheets, excluding runtime registration and stylesheet insertion.
   */
  readonly registrationProfile?: 'authored-stylesheets-only'
}

export interface ContextualCustomPropertyRegistrationCandidate {
  readonly occurrence: ContextualStylesheetOccurrence
  readonly registration: CustomPropertyRegistration
}

interface RegistrationEvidence {
  readonly name: string
  readonly candidates: readonly ContextualCustomPropertyRegistrationCandidate[]
}

export type ContextualCustomPropertyRegistrationEvidence =
  | (RegistrationEvidence & {
      readonly status: 'candidate'
    })
  | (RegistrationEvidence & {
      readonly status: 'registered'
      readonly source: 'authored-stylesheets-only'
      readonly candidate: ContextualCustomPropertyRegistrationCandidate
      readonly interpretation: Extract<
        CustomPropertyRegistrationDescriptorInterpretation,
        { readonly status: 'supported' }
      >
    })
  | (RegistrationEvidence & {
      readonly status: 'unregistered'
      readonly source: 'supplied-environment' | 'authored-stylesheets-only'
    })
  | (RegistrationEvidence & {
      readonly status: 'unavailable'
      readonly reason:
        | 'profile-unavailable'
        | 'stylesheet-coverage-incomplete'
        | 'registration-discovery-incomplete'
    })

function getRegistrationCoverageLimitation(
  association: ContextualStylesheetAssociation,
): 'stylesheet-coverage-incomplete' | 'registration-discovery-incomplete' | undefined {
  const isHtmlDocument =
    association.context.kind === 'document' &&
    association.context.analysis.document.languageId === 'html'

  if (
    association.order.status !== 'complete' ||
    (!isHtmlDocument && association.moduleStylesheetProfile !== 'retained-static-imports')
  ) {
    return 'stylesheet-coverage-incomplete'
  }

  for (const { occurrence } of association.occurrences) {
    const findings = occurrence.analysis.result.customPropertyRegistrations

    if (
      !findings?.complete ||
      findings.registrations.some((registration) => registration.name === undefined)
    ) {
      return 'registration-discovery-incomplete'
    }
  }

  return undefined
}

function hasEstablishedRegistrationActivation(
  association: ContextualStylesheetAssociation,
  candidate: ContextualCustomPropertyRegistrationCandidate,
): boolean {
  const { occurrence } = candidate

  const inclusionEstablished =
    occurrence.association === 'established' ||
    (association.moduleStylesheetProfile === 'retained-static-imports' &&
      occurrence.moduleSequenceIndex !== undefined)

  const nativeHtmlResource =
    association.context.kind === 'document' &&
    association.context.analysis.document.languageId === 'html' &&
    occurrence.association === 'established' &&
    occurrence.resource.location.uri === association.context.ownerUri

  return (
    inclusionEstablished &&
    (occurrence.resource.scopes.length > 0 || nativeHtmlResource) &&
    occurrence.resource.scopes.every(({ kind }) => kind === 'global') &&
    occurrence.resource.component === undefined &&
    evaluateContextualStylesheetActivation(occurrence) === 'match'
  )
}

/**
 * Collects registration evidence and establishes supported registrations
 * under an explicit authored stylesheet profile.
 *
 * Registrations are not ordinary selector-matched declarations.
 * All potentially associated stylesheet occurrences are considered.
 */
export function getContextualCustomPropertyRegistrationEvidence(
  association: ContextualStylesheetAssociation,
  name: string,
  options: ContextualCustomPropertyRegistrationOptions = {},
): ContextualCustomPropertyRegistrationEvidence {
  const candidates = Object.freeze(
    association.occurrences.flatMap((occurrence) =>
      (occurrence.occurrence.analysis.result.customPropertyRegistrations?.registrations ?? [])
        .filter((registration) => registration.name === name)
        .map((registration) => Object.freeze({ occurrence, registration })),
    ),
  )

  const evidence = { name, candidates }

  if (candidates.length > 0) {
    const candidate = candidates[0]

    if (
      candidate &&
      candidates.length === 1 &&
      options.registrationProfile === 'authored-stylesheets-only' &&
      !options.unregisteredCustomProperties?.includes(name) &&
      getRegistrationCoverageLimitation(association) === undefined &&
      hasEstablishedRegistrationActivation(association, candidate)
    ) {
      const interpretation = interpretCustomPropertyRegistrationDescriptors(candidate.registration)

      if (interpretation.status === 'supported') {
        return Object.freeze({
          ...evidence,
          status: 'registered',
          source: 'authored-stylesheets-only',
          candidate,
          interpretation,
        })
      }
    }

    return Object.freeze({
      ...evidence,
      status: 'candidate',
    })
  }

  if (options.unregisteredCustomProperties?.includes(name)) {
    return Object.freeze({
      ...evidence,
      status: 'unregistered',
      source: 'supplied-environment',
    })
  }

  if (options.registrationProfile !== 'authored-stylesheets-only') {
    return Object.freeze({
      ...evidence,
      status: 'unavailable',
      reason: 'profile-unavailable',
    })
  }

  const limitation = getRegistrationCoverageLimitation(association)

  if (limitation !== undefined) {
    return Object.freeze({
      ...evidence,
      status: 'unavailable',
      reason: limitation,
    })
  }

  return Object.freeze({
    ...evidence,
    status: 'unregistered',
    source: 'authored-stylesheets-only',
  })
}
