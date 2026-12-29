import type { ProjectAnalysisResult } from '@deansu/core'
import type { UiDiagnostic, UiDiagnosticSeveritySummary } from '@deansu/ui'
import { presentSourceDocument, presentSourceLocation } from './source-presentation.js'

import { describePlaygroundFallback } from './fallback-presentation.js'

export const diagnosticSummaries: readonly UiDiagnosticSeveritySummary[] = [
  { severity: 'error', label: 'Errors' },
  { severity: 'warning', label: 'Warnings' },
  { severity: 'info', label: 'Information' },
  { severity: 'hint', label: 'Hints' },
]

export function presentPlaygroundDiagnostics(
  project: ProjectAnalysisResult,
): readonly UiDiagnostic[] {
  const reported: UiDiagnostic[] = project.diagnostics.map((diagnostic, index) => {
    const source = diagnostic.location
      ? presentSourceLocation(diagnostic.location)
      : diagnostic.documentUri
        ? presentSourceDocument(diagnostic.documentUri)
        : undefined

    return {
      id: `${diagnostic.source}:${diagnostic.code}:${index}`,
      severity: diagnostic.severity,
      severityLabel: diagnostic.severity,
      title: diagnostic.message,
      description: `${diagnostic.source}: ${diagnostic.code}`,
      ...(source ? { source } : {}),
      ...(diagnostic.relatedLocations
        ? {
            relatedLocations: diagnostic.relatedLocations.map(presentSourceLocation),
          }
        : {}),
    }
  })

  const { potentiallyUnresolvedReferences, potentialCycles } = project.findings.customProperties

  const unresolved: UiDiagnostic[] = potentiallyUnresolvedReferences.map((reference, index) => ({
    id: `inferred:unresolved-property:${index}`,
    severity: reference.fallback ? 'info' : 'warning',
    severityLabel: reference.fallback ? 'Potential issue' : 'Potential warning',
    title: `Potentially unresolved custom property: ${reference.name}`,
    description: `No compatible definition was found in the indexed sources. ${describePlaygroundFallback(reference.fallback)}.`,
    source: presentSourceLocation(reference.location),
  }))

  const cycles: UiDiagnostic[] = potentialCycles.map((cycle, index) => ({
    id: `inferred:property-cycle:${index}`,
    severity: 'warning',
    severityLabel: 'Potential warning',
    title: 'Potential custom property dependency cycle',
    description:
      `${cycle.definitions.map(({ name }) => name).join(' → ')}. ` +
      'These dependencies may form a cycle, but simultaneous applicability is not established.',
    relatedLocations: cycle.definitions.map(({ location }) => presentSourceLocation(location)),
  }))

  return [...reported, ...unresolved, ...cycles]
}
