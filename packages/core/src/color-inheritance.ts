import type { MarkupElement, StyleRule } from '@deansu/contracts'
import { rankPropertyDeclarations, type PropertyRanking } from './declaration-priority.js'
import { isSupportedDocumentPath } from './selector-match.js'
import { classifyColorInheritanceValue } from './color-inheritance-value.js'

export interface ColorTraceStep {
  readonly element: MarkupElement
  readonly ranking: PropertyRanking
  readonly kind: 'inherit' | 'declaration' | 'initial' | 'unresolved' | 'ancestor'
}

function classify(ranking: PropertyRanking, root: boolean): ColorTraceStep['kind'] {
  if (ranking.conditional.length > 0 || ranking.unsupported.length > 0) {
    return 'unresolved'
  }

  return classifyColorInheritanceValue(ranking.leading?.declaration.value, root)
}

/**
 * Traces author color declarations from the inspected element toward the root.
 *
 * The supplied path must begin with the HTML document element.
 * An ancestor following a local declaration is included for context only.
 *
 * Declaration values are neither validated nor computed.
 */
export function traceColorInheritance(
  rules: readonly StyleRule[],
  path: readonly MarkupElement[],
): readonly ColorTraceStep[] {
  if (!isSupportedDocumentPath(path)) {
    return []
  }

  const steps: ColorTraceStep[] = []

  let contextOnly = false

  for (const [offset, element] of path.toReversed().entries()) {
    const prefix = path.slice(0, path.length - offset)
    const ranking = rankPropertyDeclarations(rules, prefix, 'color')

    if (contextOnly) {
      if (!ranking.leading) {
        continue
      }

      steps.push({
        element,
        ranking,
        kind: 'ancestor',
      })

      break
    }

    const kind = classify(ranking, prefix.length === 1)

    steps.push({ element, ranking, kind })

    if (kind === 'unresolved') {
      break
    }

    contextOnly = kind !== 'inherit'
  }

  return steps
}
