import type { MarkupClassEvidence } from '@deansu/contracts'
import { asciiLowercase } from './ascii.js'
import type { ContextualSelectorMatch } from './contextual-selector-outcome.js'

/**
 * Evaluates class membership independently of element presence,
 * ancestry, styling scope, and runtime component relationships.
 */
export function matchClassMembership(
  name: string,
  evidence: MarkupClassEvidence | undefined,
  asciiInsensitive = false,
): ContextualSelectorMatch {
  if (name.length === 0 || /[\t\n\f\r ]/.test(name)) {
    return 'no-match'
  }

  if (!evidence) {
    return 'uncertain'
  }

  const matches = (candidate: string): boolean =>
    asciiInsensitive ? asciiLowercase(candidate) === asciiLowercase(name) : candidate === name

  if (evidence.established.some(matches)) {
    return 'match'
  }

  if (evidence.possible.some(matches)) {
    return 'conditional'
  }

  return evidence.complete ? 'no-match' : 'uncertain'
}
