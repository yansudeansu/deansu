import type { ContextualSelectorMatch } from './contextual-selector-outcome.js'
import type { SelectorMatch } from './selector-match.js'

/**
 * Combines constraints that must all hold.
 *
 * An established non-match excludes the selector even when
 * another constraint cannot be evaluated.
 */
export function combineRequiredMatches(first: SelectorMatch, second: SelectorMatch): SelectorMatch
export function combineRequiredMatches(
  first: ContextualSelectorMatch,
  second: ContextualSelectorMatch,
): ContextualSelectorMatch
export function combineRequiredMatches(
  first: ContextualSelectorMatch,
  second: ContextualSelectorMatch,
): ContextualSelectorMatch {
  if (first === 'no-match' || second === 'no-match') {
    return 'no-match'
  }

  if (first === 'unsupported' || second === 'unsupported') {
    return 'unsupported'
  }

  if (first === 'uncertain' || second === 'uncertain') {
    return 'uncertain'
  }

  if (first === 'conditional' || second === 'conditional') {
    return 'conditional'
  }

  return 'match'
}

/**
 * Combines alternative ways for a selector to match.
 *
 * An established match is sufficient even when another
 * alternative cannot be evaluated.
 */
export function combineAlternativeMatches(
  first: SelectorMatch,
  second: SelectorMatch,
): SelectorMatch
export function combineAlternativeMatches(
  first: ContextualSelectorMatch,
  second: ContextualSelectorMatch,
): ContextualSelectorMatch
export function combineAlternativeMatches(
  first: ContextualSelectorMatch,
  second: ContextualSelectorMatch,
): ContextualSelectorMatch {
  if (first === 'match' || second === 'match') {
    return 'match'
  }

  if (first === 'unsupported' || second === 'unsupported') {
    return 'unsupported'
  }

  if (first === 'uncertain' || second === 'uncertain') {
    return 'uncertain'
  }

  if (first === 'conditional' || second === 'conditional') {
    return 'conditional'
  }

  return 'no-match'
}

/**
 * Negates established outcomes without converting uncertainty
 * into an established match or non-match.
 */
export function negateSelectorMatch(match: SelectorMatch): SelectorMatch
export function negateSelectorMatch(match: ContextualSelectorMatch): ContextualSelectorMatch
export function negateSelectorMatch(match: ContextualSelectorMatch): ContextualSelectorMatch {
  switch (match) {
    case 'match':
      return 'no-match'
    case 'no-match':
      return 'match'
    case 'conditional':
    case 'uncertain':
    case 'unsupported':
      return match
  }
}
