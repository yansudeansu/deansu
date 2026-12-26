import type { PotentialStyleConflict, StyleSelector } from '@deansu/contracts'
import { matchSelectorPattern, type DocumentAnalysis } from '@deansu/core'
import { buildPlaygroundTargets, targetPath, type Target } from './targets.js'

/**
 * Undefined represents a selector whose matches cannot be established.
 * An empty set represents a supported selector with no matching elements.
 */
type SelectorTargets = ReadonlySet<Target> | undefined

/**
 * Refines CSS-only conflicts using the available Playground HTML.
 *
 * Conditional matches remain possible. Unsupported selectors and incomplete
 * document traversal preserve the original uncertainty.
 */
export function filterPlaygroundStyleConflicts(
  conflicts: readonly PotentialStyleConflict[],
  documents: readonly DocumentAnalysis[],
): readonly PotentialStyleConflict[] {
  if (!conflicts.length) {
    return conflicts
  }

  const { targets, complete } = buildPlaygroundTargets(documents)

  if (!complete) {
    return conflicts
  }

  const paths = targets.map((target) => ({
    target,
    path: targetPath(target),
  }))

  const cache = new Map<StyleSelector, SelectorTargets>()

  function matchingTargets(selector: StyleSelector): SelectorTargets {
    if (cache.has(selector)) {
      return cache.get(selector)
    }

    const matches = new Set<Target>()

    for (const { target, path } of paths) {
      const match = matchSelectorPattern(selector.pattern, path)

      if (match === 'unsupported') {
        cache.set(selector, undefined)
        return undefined
      }

      if (match === 'match' || match === 'conditional') {
        matches.add(target)
      }
    }

    cache.set(selector, matches)

    return matches
  }

  return conflicts.filter(({ first, second }) => {
    const firstTargets = matchingTargets(first.selector)
    const secondTargets = matchingTargets(second.selector)

    if (!firstTargets || !secondTargets) {
      return true
    }

    for (const target of firstTargets) {
      if (secondTargets.has(target)) {
        return true
      }
    }

    return false
  })
}
