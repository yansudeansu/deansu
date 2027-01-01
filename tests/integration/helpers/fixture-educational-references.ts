import { expect } from 'vitest'
import type { ContextualExplanation } from '../../../packages/core/src/contextual-explanation.js'
import {
  getContextualEducationalReferences,
  type ContextualEducationalConcept,
} from '../../../packages/core/src/contextual-educational-references.js'
import {
  getContextualExplanationConcepts,
  getContextualExplanationEducationalReferences,
} from '../../../packages/core/src/contextual-explanation-concepts.js'

/**
 * Verifies exact educational associations without reconstructing
 * the underlying analysis or explanation evidence.
 */
export function expectEducationalReferences(
  explanation: ContextualExplanation | undefined,
  expectedConcepts: readonly ContextualEducationalConcept[],
): void {
  if (explanation === undefined) {
    throw new Error('Expected contextual explanation')
  }

  const concepts = getContextualExplanationConcepts(explanation)
  const references = getContextualExplanationEducationalReferences(explanation)

  expect(concepts).toEqual(expectedConcepts)

  const catalogReferences = expectedConcepts.flatMap((concept) => {
    const associated = getContextualEducationalReferences(concept)

    expect(associated.length).toBeGreaterThan(0)

    return associated
  })

  const expectedIds = [...new Set(catalogReferences.map(({ id }) => id))]

  expect(references.map(({ id }) => id)).toEqual(expectedIds)

  for (const reference of references) {
    expect(reference).toEqual(catalogReferences.find(({ id }) => id === reference.id))
  }

  expect(Object.isFrozen(concepts)).toBe(true)
  expect(Object.isFrozen(references)).toBe(true)
}
