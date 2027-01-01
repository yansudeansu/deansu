import {
  collectContextualConflicts,
  type ContextualConflictAnalysis,
} from './contextual-conflicts.js'
import {
  collectContextualStylesheets,
  type ContextualStylesheetOptions,
} from './contextual-stylesheets.js'
import { collectMarkupContexts } from './markup-context.js'
import type { ProjectAnalysisResult } from './project-analysis.js'

/**
 * Evaluates contextual conflicts on demand for a project snapshot.
 *
 * Source-level findings remain unchanged. Results belong to the
 * supplied snapshot and do not establish runtime cascade winners.
 */
export function analyzeProjectContextualConflicts(
  project: ProjectAnalysisResult,
  options: ContextualStylesheetOptions = {},
): readonly ContextualConflictAnalysis[] {
  const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)

  const associations = collectContextualStylesheets(project, contexts, options)

  return collectContextualConflicts(associations, project.componentStyleBoundaries)
}
