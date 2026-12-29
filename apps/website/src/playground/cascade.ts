import type { StyleConflictCandidate, StyleRule } from '@deansu/contracts'
import {
  getComparablePropertyName,
  matchSelectorPattern,
  rankPropertyDeclarations,
  traceColorInheritance,
  type ColorTraceStep,
} from '@deansu/core'
import type { PlaygroundAnalysisResult } from './analysis.js'
import { buildPlaygroundTargets, targetPath, type Target } from './targets.js'

interface Row {
  readonly candidate: StyleConflictCandidate
  readonly label: string
  readonly kind: 'leading' | 'lower' | 'other'
}

const reasons = {
  importance: 'Overridden by !important',
  specificity: 'Lower specificity',
  'source-order': 'Earlier in source',
}

/**
 * Returns the markup elements available for cascade inspection.
 */
export function cascadeTargets(result: PlaygroundAnalysisResult): readonly Target[] {
  return buildPlaygroundTargets(result.effectiveDocuments, result.externalTemplates).targets
}

/**
 * Discovers authored properties for the inspected element.
 * Preserves source order among equally prioritized findings.
 */
export function cascadeReports(rules: readonly StyleRule[], target: Target) {
  const path = targetPath(target)

  const direct = rules.filter((rule) =>
    rule.selectors.some((selector) => matchSelectorPattern(selector.pattern, path) !== 'no-match'),
  )

  // Color also needs ancestor rules when no direct color is declared.
  const names = new Set(['color'])

  for (const rule of direct) {
    for (const declaration of rule.declarations) {
      const name = getComparablePropertyName(declaration)

      if (name !== undefined) {
        names.add(name)
      }
    }
  }

  return [...names]
    .map((name) => ({
      name,
      report: inspectCascade(name === 'color' ? rules : direct, target, name),
    }))
    .filter(({ name, report }) =>
      report.rows.some((row) => getComparablePropertyName(row.candidate.declaration) === name),
    )
    .map((item) => ({
      ...item,
      competing: item.report.rows.some((row) => row.kind === 'lower'),
    }))
    .toSorted((a, b) => Number(b.competing) - Number(a.competing))
}

/**
 * Prepares static cascade findings for the playground inspector.
 */
export function inspectCascade(rules: readonly StyleRule[], target: Target, property: string) {
  const path = targetPath(target)

  const steps: readonly ColorTraceStep[] =
    property === 'color' && path[0]?.tagName === 'html'
      ? traceColorInheritance(rules, path)
      : [
          {
            element: target.element,
            kind: 'declaration',
            ranking: rankPropertyDeclarations(rules, path, property),
          },
        ]

  const rows: Row[] = []
  const trail: string[] = []

  let note =
    property === 'color' && path[0]?.tagName !== 'html'
      ? 'Color inheritance beyond this template is not evaluated.'
      : ''

  for (const { element, ranking, kind } of steps) {
    const { leading, lowerPriority, conditional, unsupported } = ranking

    if (kind === 'ancestor') {
      if (leading) {
        rows.push({
          candidate: leading,
          label: 'Ancestor only',
          kind: 'other',
        })
      }

      continue
    }

    trail.push(element.tagName)

    if (kind === 'initial') {
      note = 'The author trace ends at the initial color.'
    }

    if (kind === 'unresolved') {
      note = 'The final color cannot be inferred from these declarations.'
    }

    if (leading) {
      let label = 'Highest priority'

      if (kind === 'inherit') {
        label = 'Inherits color'
      } else if (kind === 'initial') {
        label = 'Initial color'
      } else if (kind === 'unresolved' || unsupported.length) {
        label = 'Leading supported rule'
      } else if (conditional.length) {
        label = 'Base rule'
      } else if (element !== target.element) {
        label = 'Inherited from ' + element.tagName
      }

      rows.push({
        candidate: leading,
        label,
        kind: 'leading',
      })
    }

    for (const { candidate, reason } of lowerPriority) {
      rows.push({
        candidate,
        label: reasons[reason],
        kind: 'lower',
      })
    }

    for (const candidate of conditional) {
      rows.push({
        candidate,
        label: 'Conditional',
        kind: 'other',
      })
    }

    for (const candidate of unsupported) {
      rows.push({
        candidate,
        label: 'Not evaluated',
        kind: 'other',
      })
    }
  }

  return { rows, trail, note }
}
