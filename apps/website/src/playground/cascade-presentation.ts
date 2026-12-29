import { evaluateClassScopeCompatibility, type ProjectAnalysisResult } from '@deansu/core'
import type { UiCascadeInspectorTarget } from '@deansu/ui'
import { cascadeReports, cascadeTargets } from './cascade.js'
import { presentSourceLocation } from './source-presentation.js'

export function presentPlaygroundCascade(
  project: ProjectAnalysisResult,
): readonly UiCascadeInspectorTarget[] {
  const boundaryRules = new Set(
    project.componentStyleBoundaries
      .filter(({ findings }) => findings.boundaries.length > 0)
      .flatMap(({ result }) => result.rules.map((rule) => JSON.stringify(rule))),
  )

  return cascadeTargets(project).map((target) => {
    const component = target.element.component

    const rules = project.contextualFindings.styleRules.filter((rule) => {
      const compatibility = evaluateClassScopeCompatibility(
        rule.scopes,
        component ? { component } : {},
      )

      return compatibility !== 'restricted' || boundaryRules.has(JSON.stringify(rule))
    })

    const source =
      target.element.origin === 'authored'
        ? presentSourceLocation(target.element.startTagLocation ?? target.element.location)
        : undefined

    return {
      id: target.key,
      label: target.name,
      ...(target.parent ? { parentId: target.parent.key } : {}),
      ...(source ? { source } : {}),
      properties: cascadeReports(rules, target).map(({ name, report }) => {
        const documents = new Set(
          report.rows.map(({ candidate }) => candidate.declaration.location.uri),
        )

        const uncertain =
          documents.size > 1 ||
          report.rows.some(
            ({ candidate, label }) =>
              label === 'Not evaluated' ||
              target.element.origin !== 'authored' ||
              candidate.rule.location.uri !== target.element.location.uri,
          )

        const explanation = uncertain
          ? 'Declaration applicability, cascade priority or inheritance could not be established.'
          : [report.trail.length > 1 ? report.trail.join(' → ') : '', report.note]
              .filter(Boolean)
              .join(' ')

        return {
          name,
          ...(explanation ? { explanation } : {}),
          declarations: report.rows.map(({ candidate, label, kind }, index) => ({
            id: `${target.key}:${name}:${index}`,
            selector: candidate.selector.text,
            property: candidate.declaration.property,
            value: candidate.declaration.value.trim(),
            important: candidate.declaration.important,
            ...(candidate.selector.specificity
              ? { specificity: candidate.selector.specificity.join(',') }
              : {}),
            reason:
              uncertain && label !== 'Conditional' && label !== 'Not evaluated'
                ? 'Potentially applicable declaration'
                : label,
            kind: uncertain || kind === 'other' ? ('neutral' as const) : kind,
            source: presentSourceLocation(candidate.declaration.location),
          })),
        }
      }),
    }
  })
}

/**
 * Selects an authored inspection target using available declaration evidence.
 * Candidate counts guide discovery without establishing cascade priority.
 */
export function selectPlaygroundCascadeTarget(
  targets: readonly UiCascadeInspectorTarget[],
  current: string | null,
): string | null {
  if (targets.some(({ id }) => id === current)) {
    return current
  }

  let selected = targets.find(({ source }) => source) ?? targets[0]
  let bestScore = 0

  for (const target of targets) {
    if (!target.source) {
      continue
    }

    const competing = target.properties.filter(
      ({ declarations }) =>
        declarations.filter(({ reason }) => reason !== 'Conditional' && reason !== 'Not evaluated')
          .length > 1,
    ).length

    const conditional = target.properties.some(({ declarations }) =>
      declarations.some(({ reason }) => reason === 'Conditional'),
    )

    const inherited = target.properties.some(({ declarations }) =>
      declarations.some(({ reason }) => reason.startsWith('Inherited from ')),
    )

    const score = competing
      ? 3 + competing
      : conditional
        ? 3
        : inherited
          ? 2
          : target.properties.length
            ? 1
            : 0

    if (score > bestScore) {
      selected = target
      bestScore = score
    }
  }

  return selected?.id ?? null
}
