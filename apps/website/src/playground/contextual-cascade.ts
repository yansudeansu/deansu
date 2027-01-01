import {
  collectContextualInlineStyles,
  collectContextualStylesheets,
  collectMarkupContexts,
  collectMarkupTargets,
  explainContextualInheritance,
  explainContextualPriority,
  getComparablePropertyName,
  getMarkupTargetKey,
  rankContextualPropertyDeclarations,
  substituteContextualPropertyValue,
  type ContextualPropertyValueResult,
  traceContextualColorInheritance,
  type ContextualColorTraceStep,
  type ContextualExplanation,
  type ContextualPropertyRanking,
  type ContextualStylesheetAssociation,
  type ContextualStylesheetOptions,
  type MarkupTarget,
} from '@deansu/core'
import type { PlaygroundAnalysisResult } from './analysis.js'

export interface PlaygroundContextualTarget {
  readonly id: string
  readonly parentId?: string
  readonly target: MarkupTarget
  readonly association: ContextualStylesheetAssociation
}

export interface PlaygroundContextualPropertyReport {
  readonly ranking: ContextualPropertyRanking
  readonly valueResolution?: Extract<
    ContextualPropertyValueResult,
    { readonly status: 'substituted' }
  >
  readonly explanations: readonly ContextualExplanation[]
  readonly inheritance: readonly ContextualColorTraceStep[]
  readonly inheritanceExplanations: readonly ContextualExplanation[]
}

/**
 * Connects authored markup targets with their actual Core stylesheet
 * associations, preserving contextual identities and parent relationships.
 */
export function collectPlaygroundContextualTargets(
  project: PlaygroundAnalysisResult,
  options: ContextualStylesheetOptions = project,
): readonly PlaygroundContextualTarget[] {
  const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)

  const associations = collectContextualStylesheets(project, contexts, options)

  return associations.flatMap((association) =>
    collectMarkupTargets(association.context).map((target) => {
      const parentPath = target.path.slice(0, -1)
      const parent = parentPath.at(-1)

      const parentId = parent
        ? getMarkupTargetKey({
            context: target.context,
            element: parent,
            path: parentPath,
          })
        : undefined

      return {
        id: getMarkupTargetKey(target),
        ...(parentId === undefined ? {} : { parentId }),
        target,
        association,
      }
    }),
  )
}

/**
 * Discovers authored property names without determining applicability.
 *
 * The contextual ranking remains responsible for establishing how
 * declarations contribute to a particular property and markup target.
 */
export function getPlaygroundContextualProperties(
  project: PlaygroundAnalysisResult,
  entry: PlaygroundContextualTarget,
): readonly string[] {
  const names = new Set<string>(['color'])

  for (const { occurrence } of entry.association.occurrences) {
    for (const rule of occurrence.analysis.result.rules) {
      for (const declaration of rule.declarations) {
        const name = getComparablePropertyName(declaration)

        if (name !== undefined) {
          names.add(name)
        }
      }
    }
  }

  for (const { analysis } of collectContextualInlineStyles(project, entry.target)) {
    for (const declaration of analysis.declarations) {
      const name = getComparablePropertyName(declaration)

      if (name !== undefined) {
        names.add(name)
      }
    }
  }

  return [...names]
}

/**
 * Retrieves shared contextual analysis and its structured explanations
 * for one property of one selected authored markup target.
 */
export function inspectPlaygroundContextualProperty(
  project: PlaygroundAnalysisResult,
  entry: PlaygroundContextualTarget,
  property: string,
): PlaygroundContextualPropertyReport {
  const { target, association } = entry

  const inheritance =
    property === 'color'
      ? traceContextualColorInheritance(
          target,
          association,
          project.componentStyleBoundaries,
          project,
        )
      : []

  const ranking =
    inheritance[0]?.ranking ??
    rankContextualPropertyDeclarations(
      target,
      association,
      property,
      project.componentStyleBoundaries,
      project,
    )

  const valueResolution = substituteContextualPropertyValue(target, association, ranking, project, {
    registrationProfile: 'authored-stylesheets-only',
  })

  return {
    ranking,
    ...(valueResolution.status === 'substituted' ? { valueResolution } : {}),
    explanations: explainContextualPriority(target, ranking),
    inheritance,
    inheritanceExplanations: explainContextualInheritance(inheritance),
  }
}
