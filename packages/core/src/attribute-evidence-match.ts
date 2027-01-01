import type { MarkupAttributesEvidence, SelectorAttributeTest } from '@deansu/contracts'
import { asciiLowercase } from './ascii.js'
import type { ContextualSelectorMatch } from './contextual-selector-outcome.js'
import { matchesSerializedAttribute } from './html-attribute-match.js'

/**
 * Evaluates normalized DOM attribute evidence without assuming
 * that authored attributes are serialized DOM attributes.
 */
export function matchAttributeEvidence(
  test: SelectorAttributeTest,
  evidence: MarkupAttributesEvidence,
  htmlElement: boolean,
): ContextualSelectorMatch {
  const name = htmlElement ? asciiLowercase(test.name) : test.name
  const candidates = evidence.attributes.filter((attribute) => attribute.name === name)

  if (candidates.length > 1) {
    return 'uncertain'
  }

  const attribute = candidates[0]

  if (!attribute) {
    return evidence.complete ? 'no-match' : 'uncertain'
  }

  if (test.operator === null) {
    if (!attribute.mayBeAbsent) {
      return 'match'
    }

    if (attribute.values.length > 0) {
      return 'conditional'
    }

    return attribute.complete ? 'no-match' : 'uncertain'
  }

  if (!attribute.complete) {
    return 'uncertain'
  }

  const matches = attribute.values.filter((value) =>
    matchesSerializedAttribute(test, value, htmlElement),
  ).length

  if (matches === 0) {
    return 'no-match'
  }

  if (matches === attribute.values.length && !attribute.mayBeAbsent) {
    return 'match'
  }

  return 'conditional'
}
