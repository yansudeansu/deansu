import { describe, expect, it } from 'vitest'
import { formatContextualExplanationEnglish } from '../src/contextual-explanation-english.js'
import type { ExplanationOrderingLimitationParameters } from '../src/contextual-explanation-parameters.js'
import type { ContextualExplanationReason } from '../src/contextual-explanation-reason.js'

type OrderingLimitationReason = Extract<
  ContextualExplanationReason,
  { family: 'ordering-limitation' }
>['code']

describe('English ordering limitation descriptions', () => {
  const cases: readonly {
    readonly reason: OrderingLimitationReason
    readonly description: string
  }[] = [
    {
      reason: 'framework-unavailable',
      description: 'markup analysis is unavailable',
    },
    {
      reason: 'framework-incomplete',
      description: 'markup analysis is incomplete',
    },
    {
      reason: 'external-discovery-unavailable',
      description: 'external stylesheet discovery is unavailable',
    },
    {
      reason: 'occurrence-mismatch',
      description: 'authored stylesheet occurrences do not match the available analysis',
    },
    {
      reason: 'root-interpretation-failed',
      description: 'a stylesheet interpretation failed',
    },
    {
      reason: 'stylesheet-interpretation-incomplete',
      description: 'a stylesheet interpretation is incomplete',
    },
    {
      reason: 'import-discovery-unavailable',
      description: 'stylesheet import discovery is unavailable',
    },
    {
      reason: 'import-resolution-restricted',
      description: 'stylesheet import resolution is restricted',
    },
    {
      reason: 'imported-interpretation-failed',
      description: 'an imported stylesheet interpretation failed',
    },
  ]

  it.each(cases)('describes $reason', ({ reason, description }) => {
    const parameters: ExplanationOrderingLimitationParameters = {
      property: 'color',
      status: 'uncertain',
      orderEstablished: false,
      stylesheetOrderStatus: reason === 'framework-unavailable' ? 'unavailable' : 'incomplete',
    }

    expect(
      formatContextualExplanationEnglish({
        reason: { family: 'ordering-limitation', code: reason },
        parameters,
        evidence: [],
      }),
    ).toBe(
      `Cascade ordering for "${parameters.property}" cannot be fully established because ${description}.`,
    )
  })
})
