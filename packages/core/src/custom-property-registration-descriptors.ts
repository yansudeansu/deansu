import type {
  CustomPropertyRegistration,
  CustomPropertyRegistrationDescriptor,
} from '@deansu/contracts'
import { isSupportedCustomPropertyLiteral } from './custom-property-literal.js'

export type SupportedCustomPropertyRegistrationSyntax = '*' | '<length>' | '<number>' | '<color>'

export type CustomPropertyRegistrationInitialValue =
  | { readonly kind: 'guaranteed-invalid' }
  | {
      readonly kind: 'authored-literal'
      readonly value: string
      readonly descriptor: CustomPropertyRegistrationDescriptor
    }

export type CustomPropertyRegistrationDescriptorLimitation =
  | 'registration-name-unavailable'
  | 'placement-unavailable'
  | 'nested-registration'
  | 'descriptor-block-incomplete'
  | 'descriptor-set-unsupported'
  | 'syntax-unsupported'
  | 'inheritance-unsupported'
  | 'initial-value-required'
  | 'initial-value-unsupported'

export type CustomPropertyRegistrationDescriptorInterpretation =
  | {
      readonly status: 'supported'
      readonly registration: CustomPropertyRegistration
      readonly syntax: SupportedCustomPropertyRegistrationSyntax
      readonly inherits: boolean
      readonly initialValue: CustomPropertyRegistrationInitialValue
    }
  | {
      readonly status: 'unsupported'
      readonly registration: CustomPropertyRegistration
      readonly reason: CustomPropertyRegistrationDescriptorLimitation
    }

function supportsInitialValue(
  syntax: SupportedCustomPropertyRegistrationSyntax,
  value: string,
): boolean {
  if (value === '' || /^(?:inherit|initial|unset|revert|revert-layer)$/i.test(value)) {
    return false
  }

  switch (syntax) {
    case '*':
      return isSupportedCustomPropertyLiteral(value)

    case '<length>':
      return (
        /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)px$/i.test(value) && Number.isFinite(Number.parseFloat(value))
      )

    case '<number>':
      return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) && Number.isFinite(Number(value))

    case '<color>':
      return /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)
  }
}

/**
 * Shares the existing bounded registration literal interpretation
 * with authored definition resolution.
 *
 * Universal syntax also permits an empty custom property value.
 */
export function isSupportedRegisteredCustomPropertyLiteral(
  syntax: SupportedCustomPropertyRegistrationSyntax,
  value: string,
): boolean {
  return (syntax === '*' && value === '') || supportsInitialValue(syntax, value)
}

/**
 * Interprets an explicitly supported subset of authored registration
 * descriptors without establishing registration activation or precedence.
 *
 * Complex syntax grammars and initial-value computation remain deferred.
 */
export function interpretCustomPropertyRegistrationDescriptors(
  registration: CustomPropertyRegistration,
): CustomPropertyRegistrationDescriptorInterpretation {
  function unsupported(
    reason: CustomPropertyRegistrationDescriptorLimitation,
  ): CustomPropertyRegistrationDescriptorInterpretation {
    return Object.freeze({
      status: 'unsupported',
      registration,
      reason,
    })
  }

  if (!registration.name?.startsWith('--') || registration.name.length <= 2) {
    return unsupported('registration-name-unavailable')
  }

  if (registration.placement === undefined) {
    return unsupported('placement-unavailable')
  }

  if (registration.placement !== 'stylesheet-root') {
    return unsupported('nested-registration')
  }

  if (!registration.descriptorBlockComplete) {
    return unsupported('descriptor-block-incomplete')
  }

  const descriptors = new Map<string, CustomPropertyRegistrationDescriptor>()

  for (const descriptor of registration.descriptors) {
    if (
      !['syntax', 'inherits', 'initial-value'].includes(descriptor.name) ||
      descriptor.important !== false ||
      descriptors.has(descriptor.name)
    ) {
      return unsupported('descriptor-set-unsupported')
    }

    descriptors.set(descriptor.name, descriptor)
  }

  const rawSyntax = descriptors.get('syntax')?.value.trim() ?? ''

  if ((rawSyntax[0] !== '"' && rawSyntax[0] !== "'") || rawSyntax.at(-1) !== rawSyntax[0]) {
    return unsupported('syntax-unsupported')
  }

  const syntax = rawSyntax.slice(1, -1)

  if (syntax !== '*' && syntax !== '<length>' && syntax !== '<number>' && syntax !== '<color>') {
    return unsupported('syntax-unsupported')
  }

  const inherits = descriptors.get('inherits')?.value.trim().toLowerCase()

  if (inherits !== 'true' && inherits !== 'false') {
    return unsupported('inheritance-unsupported')
  }

  const initial = descriptors.get('initial-value')

  let initialValue: CustomPropertyRegistrationInitialValue

  if (!initial) {
    if (syntax !== '*') {
      return unsupported('initial-value-required')
    }

    initialValue = Object.freeze({
      kind: 'guaranteed-invalid',
    })
  } else {
    const value = initial.value.trim()

    if (!supportsInitialValue(syntax, value)) {
      return unsupported('initial-value-unsupported')
    }

    initialValue = Object.freeze({
      kind: 'authored-literal',
      value,
      descriptor: initial,
    })
  }

  return Object.freeze({
    status: 'supported',
    registration,
    syntax,
    inherits: inherits === 'true',
    initialValue,
  })
}
