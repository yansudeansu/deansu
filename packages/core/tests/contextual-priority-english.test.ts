import { describe, expect, it } from 'vitest'
import type { ExplanationConditionalPriorityParameters } from '../src/contextual-explanation-parameters.js'
import { formatContextualExplanationEnglish } from '../src/contextual-explanation-english.js'

describe('English contextual priority explanations', () => {
  it('preserves uncertainty when conditional selector specificity is unresolved', () => {
    const parameters: ExplanationConditionalPriorityParameters = {
      property: 'color',
      status: 'conditional',
      orderEstablished: true,
      category: 'conditional',
      couldOverride: true,
      candidate: {
        kind: 'stylesheet',
        declaration: {
          property: 'color',
          value: 'blue',
          important: false,
        },
        selector: { text: '.card:hover' },
        propertyRelationship: 'direct',
        authoredIndex: 0,
        ruleIndex: 1,
        declarationIndex: 0,
      },
      competitor: {
        kind: 'stylesheet',
        declaration: {
          property: 'color',
          value: 'red',
          important: false,
        },
        selector: {
          text: '.card',
          specificity: [0, 1, 0],
        },
        propertyRelationship: 'direct',
        authoredIndex: 0,
        ruleIndex: 0,
        declarationIndex: 0,
      },
    }

    expect(
      formatContextualExplanationEnglish({
        reason: { family: 'conditional-priority', code: 'unresolved-specificity' },
        parameters,
        evidence: [],
      }),
    ).toBe(
      'Whether "color: blue" from ".card:hover" could override the leading declaration for "color" cannot be established because selector specificity is unresolved.',
    )
  })
})
