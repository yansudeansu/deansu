import type {
  MarkupElement,
  SelectorSpecificity,
  StyleConflictCandidate,
  StyleRule,
} from '@deansu/contracts'
import { getAffectedProperties, getComparablePropertyName } from './property-overlap.js'
import { matchSelectorPattern } from './selector-match.js'
import { compareSpecificities } from './specificity.js'
import {
  compareDeclarationPriority,
  getDeclarationPriorityReason,
  type DeclarationPriorityReason,
} from './priority-comparison.js'

export type { DeclarationPriorityReason } from './priority-comparison.js'

interface RankedCandidate extends StyleConflictCandidate {
  readonly specificity: SelectorSpecificity
}

export interface PropertyRanking {
  readonly leading: StyleConflictCandidate | undefined

  readonly lowerPriority: readonly {
    readonly candidate: StyleConflictCandidate
    readonly reason: DeclarationPriorityReason
  }[]

  readonly conditional: readonly StyleConflictCandidate[]
  readonly unsupported: readonly StyleConflictCandidate[]
}

/**
 * Ranks direct author declarations for one element and normalized longhand.
 *
 * Rules must be supplied in cascade source order.
 *
 * Conditional and unsupported candidates remain separate from the
 * unconditional ranking. The result does not establish computed values.
 */
export function rankPropertyDeclarations(
  rules: readonly StyleRule[],
  path: readonly MarkupElement[],
  property: string,
): PropertyRanking {
  const ranked: RankedCandidate[] = []
  const conditional: StyleConflictCandidate[] = []
  const unsupported: StyleConflictCandidate[] = []

  for (const rule of rules) {
    const declarations = rule.declarations.filter((declaration) => {
      const name = getComparablePropertyName(declaration)

      return (
        name === property ||
        (name === 'all' &&
          !property.startsWith('--') &&
          property !== 'direction' &&
          property !== 'unicode-bidi') ||
        getAffectedProperties(declaration).includes(property)
      )
    })

    if (declarations.length === 0) {
      continue
    }

    const supported =
      rule.selectorOrigin === 'authored' &&
      rule.nesting?.length === 0 &&
      rule.layers?.length === 0 &&
      rule.scopes.length === 1 &&
      rule.scopes[0]?.kind === 'global'

    let best: Pick<RankedCandidate, 'selector' | 'specificity'> | undefined

    for (const selector of rule.selectors) {
      const match = matchSelectorPattern(selector.pattern, path)

      if (match === 'no-match') {
        continue
      }

      const specificity = selector.specificity

      if (!supported || !specificity || match === 'unsupported') {
        for (const declaration of declarations) {
          unsupported.push({ rule, selector, declaration })
        }
      } else if (match === 'conditional' || rule.conditions.length > 0) {
        for (const declaration of declarations) {
          conditional.push({ rule, selector, declaration })
        }
      } else if (!best || compareSpecificities(specificity, best.specificity) > 0) {
        best = { selector, specificity }
      }
    }

    if (!best) {
      continue
    }

    for (const declaration of declarations) {
      const candidate = { rule, declaration, ...best }

      if (getComparablePropertyName(declaration) === property) {
        ranked.push(candidate)
      } else {
        unsupported.push(candidate)
      }
    }
  }

  // Stable sorting preserves later declarations first when priority ties.
  const [leading, ...rest] = ranked
    .reverse()
    .sort((first, second) => compareDeclarationPriority(second, first))

  return {
    leading,

    lowerPriority: leading
      ? rest.map((candidate) => ({
          candidate,
          reason: getDeclarationPriorityReason(leading, candidate),
        }))
      : [],

    conditional,
    unsupported,
  }
}
