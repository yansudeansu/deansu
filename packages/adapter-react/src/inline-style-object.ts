import { interpretInlineObject, type InlineObjectInterpretation } from '@deansu/adapter-utils'
import type { InlineStyleProperty, UnresolvedInlineStyle } from '@deansu/contracts'
import {
  normalizeReactStyleProperty,
  normalizeReactStyleValue,
} from './inline-style-normalization.js'

export type ReactInlineObjectInterpretation = InlineObjectInterpretation

export function interpretReactInlineObject(
  entries: readonly (InlineStyleProperty | UnresolvedInlineStyle)[],
): ReactInlineObjectInterpretation {
  return interpretInlineObject(entries, normalizeReactStyleProperty, normalizeReactStyleValue)
}
