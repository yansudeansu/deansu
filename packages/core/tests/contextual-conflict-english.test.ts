import { describe, expect, it } from 'vitest'
import { formatContextualExplanationEnglish } from '../src/contextual-explanation-english.js'
import type { ExplanationConflictParameters } from '../src/contextual-explanation-parameters.js'

describe('English conflict applicability limitations', () => {
  const parameters: ExplanationConflictParameters = {
    tagName: 'div',
    first: {
      selector: { text: '.card' },
      declaration: {
        property: 'color',
        value: 'red',
        important: false,
      },
      applicability: 'match',
    },
    second: {
      selector: { text: '.card' },
      declaration: {
        property: 'color',
        value: 'blue',
        important: false,
      },
      applicability: 'match',
    },
    overlappingProperties: ['color'],
    reason: 'candidate-applicability',
  }

  it.each([
    [
      'outside-scope',
      'excluded',
      `The declarations cannot compete on the selected <div> element because "color: blue" from ".card" is outside the selected element's style scope.`,
    ],
    [
      'inactive',
      'excluded',
      'The declarations cannot compete on the selected <div> element because "color: blue" from ".card" is inactive in this context.',
    ],
    [
      'unsupported',
      'unsupported',
      'Whether "color: red" from ".card" and "color: blue" from ".card" compete on the selected <div> element cannot be established with the currently supported analysis.',
    ],
  ] as const)('describes %s applicability', (applicability, outcome, message) => {
    expect(
      formatContextualExplanationEnglish({
        reason: { family: 'conflict', code: outcome },
        parameters: {
          ...parameters,
          second: {
            ...parameters.second,
            applicability,
          },
        },
        evidence: [],
      }),
    ).toBe(message)
  })
})
