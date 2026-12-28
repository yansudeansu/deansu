import type {
  PotentialStyleConflict,
  SourceLocation,
  StyleConflictCandidate,
} from '@deansu/contracts'
import { findComponentStylingFindings } from './component-relationships.js'
import type { ProjectAnalysisResult } from './project-analysis.js'
import { evaluateClassScopeCompatibility, type ScopeCompatibility } from './scope-compatibility.js'

export interface PotentialComponentStyleOverride {
  readonly component: SourceLocation
  readonly associated: StyleConflictCandidate
  readonly external: StyleConflictCandidate
  readonly compatibility: ScopeCompatibility
  readonly conflict: PotentialStyleConflict
}

/**
 * Identifies potentially competing declarations involving component
 * styling and styles outside its associated resource interpretations.
 *
 * External styles are not inherently incorrect. Findings do not
 * establish selector applicability, cascade winners or runtime overrides.
 */
export function findPotentialComponentStyleOverrides(
  project: ProjectAnalysisResult,
  component: SourceLocation,
  shadowRoot?: SourceLocation,
): readonly PotentialComponentStyleOverride[] {
  const styling = findComponentStylingFindings(project, component)
  const associatedRules = new Set(styling.rules.map((rule) => JSON.stringify(rule)))

  const overrides = new Map<string, PotentialComponentStyleOverride>()

  for (const conflict of project.contextualFindings.potentialStyleConflicts) {
    const firstAssociated = associatedRules.has(JSON.stringify(conflict.first.rule))
    const secondAssociated = associatedRules.has(JSON.stringify(conflict.second.rule))

    if (firstAssociated === secondAssociated) {
      continue
    }

    const associated = firstAssociated ? conflict.first : conflict.second
    const external = firstAssociated ? conflict.second : conflict.first

    const compatibility = evaluateClassScopeCompatibility(external.rule.scopes, {
      component,
      ...(shadowRoot === undefined ? {} : { shadowRoot }),
    })

    const key = JSON.stringify([associated, external])

    if (!overrides.has(key)) {
      overrides.set(key, {
        component,
        associated,
        external,
        compatibility,
        conflict,
      })
    }
  }

  return [...overrides.values()]
}
