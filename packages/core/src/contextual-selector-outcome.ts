import type { SelectorMatch } from './selector-match.js'

/**
 * Distinguishes insufficient contextual evidence from unsupported
 * selector semantics without changing the existing document matcher API.
 */
export type ContextualSelectorMatch = SelectorMatch | 'uncertain'
