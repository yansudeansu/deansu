import type { CustomPropertyReference } from '@deansu/contracts'
import {
  getContextualCustomPropertyRegistrationEvidence,
  type ContextualCustomPropertyRegistrationEvidence,
  type ContextualCustomPropertyRegistrationOptions,
} from './contextual-custom-property-registration.js'
import type { ComponentStyleBoundaryAnalysis } from './component-style-boundaries.js'
import {
  traceContextualCustomPropertyDefinitions,
  type ContextualCustomPropertyTraceStep,
} from './contextual-custom-property-trace.js'
import type { ContextualInlineStyleSource } from './contextual-inline-styles.js'
import type { ContextualStylesheetAssociation } from './contextual-stylesheets.js'
import type { MarkupTarget } from './markup-context.js'
import { isSupportedCustomPropertyLiteral } from './custom-property-literal.js'
import { isSupportedRegisteredCustomPropertyLiteral } from './custom-property-registration-descriptors.js'

export type ContextualCustomPropertyValueOptions = ContextualCustomPropertyRegistrationOptions

export type ContextualCustomPropertyValueLimitation =
  | 'registration-unavailable'
  | 'definition-unresolved'
  | 'unsupported-definition-value'
  | 'unsupported-fallback-value'
  | 'missing-definition-and-fallback'

interface ContextualCustomPropertyValueEvidence {
  readonly reference: CustomPropertyReference
  readonly registration: ContextualCustomPropertyRegistrationEvidence
  readonly trace: readonly ContextualCustomPropertyTraceStep[]
}

export type ContextualCustomPropertyReferenceResolution =
  | (ContextualCustomPropertyValueEvidence & {
      readonly status: 'substituted'
      readonly source: 'definition' | 'fallback' | 'registration-initial'
      readonly value: string
    })
  | (ContextualCustomPropertyValueEvidence & {
      readonly status: 'unresolved'
      readonly reason: ContextualCustomPropertyValueLimitation
    })

/**
 * Resolves one already parsed custom property reference for an authored target.
 *
 * Definition selection reuses contextual cascade and inheritance evidence.
 * This query does not establish the validity or computed value of the
 * consuming declaration.
 */
export function resolveContextualCustomPropertyReference(
  target: MarkupTarget,
  association: ContextualStylesheetAssociation,
  reference: CustomPropertyReference,
  interpretations: readonly ComponentStyleBoundaryAnalysis[],
  inlineSource: ContextualInlineStyleSource,
  options: ContextualCustomPropertyValueOptions = {},
): ContextualCustomPropertyReferenceResolution {
  const registration = getContextualCustomPropertyRegistrationEvidence(
    association,
    reference.name,
    options,
  )

  const inherits =
    registration.status === 'registered'
      ? registration.interpretation.inherits
      : registration.status === 'unregistered'
        ? true
        : undefined

  const trace = traceContextualCustomPropertyDefinitions(
    target,
    association,
    reference.name,
    interpretations,
    inlineSource,
    inherits === undefined ? {} : { inherits },
  )

  const evidence = { reference, trace, registration }

  function unresolved(
    reason: ContextualCustomPropertyValueLimitation,
  ): ContextualCustomPropertyReferenceResolution {
    return Object.freeze({ ...evidence, status: 'unresolved', reason })
  }

  function substituted(
    value: string,
    source: 'definition' | 'fallback' | 'registration-initial',
  ): ContextualCustomPropertyReferenceResolution {
    return Object.freeze({ ...evidence, status: 'substituted', source, value })
  }

  if (registration.status !== 'unregistered' && registration.status !== 'registered') {
    return unresolved('registration-unavailable')
  }

  const terminal = trace.at(-1)

  if (!terminal) {
    return unresolved('definition-unresolved')
  }

  if (terminal.reason === 'authored-definition') {
    const value = terminal.ranking.leading?.declaration.value.trim()

    if (
      value === undefined ||
      !(registration.status === 'registered'
        ? isSupportedRegisteredCustomPropertyLiteral(registration.interpretation.syntax, value)
        : isSupportedCustomPropertyLiteral(value))
    ) {
      return unresolved('unsupported-definition-value')
    }

    return substituted(value, 'definition')
  }

  if (
    terminal.reason !== 'explicit-initial' &&
    terminal.reason !== 'document-root-initial' &&
    terminal.reason !== 'registration-initial'
  ) {
    return unresolved('definition-unresolved')
  }

  if (
    registration.status === 'registered' &&
    registration.interpretation.initialValue.kind === 'authored-literal'
  ) {
    return substituted(registration.interpretation.initialValue.value, 'registration-initial')
  }

  const fallback = reference.fallback?.text.trim()

  if (fallback === undefined) {
    return unresolved('missing-definition-and-fallback')
  }

  if (!isSupportedCustomPropertyLiteral(fallback)) {
    return unresolved('unsupported-fallback-value')
  }

  return substituted(fallback, 'fallback')
}
