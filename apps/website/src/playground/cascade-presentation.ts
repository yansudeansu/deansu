import {
  formatContextualExplanationEnglish,
  getContextualExplanationEducationalReferences,
  isContextualExplanationFamily,
  type ContextualDeclarationCandidate,
  type ContextualPropertyRanking,
  type ContextualStylesheetOptions,
  type DeclarationPriorityReason,
  type MarkupTarget,
} from '@deansu/core'
import type { UiCascadeInspectorTarget } from '@deansu/ui'
import {
  collectPlaygroundContextualTargets,
  getPlaygroundContextualProperties,
  inspectPlaygroundContextualProperty,
  type PlaygroundContextualPropertyReport,
} from './contextual-cascade.js'
import { presentSourceLocation } from './source-presentation.js'
import type { PlaygroundAnalysisResult } from './analysis.js'

type InspectorDeclaration = UiCascadeInspectorTarget['properties'][number]['declarations'][number]

type Declaration = InspectorDeclaration & {
  readonly contextualTargetId?: string
  readonly ruleSource?: NonNullable<InspectorDeclaration['source']>
}

type Property = Omit<UiCascadeInspectorTarget['properties'][number], 'declarations'> & {
  readonly declarations: readonly Declaration[]
}

const priorityLabels = {
  importance: 'Overridden by !important',
  'inline-precedence': 'Overridden by inline style',
  specificity: 'Lower specificity',
  'source-order': 'Earlier in source',
} satisfies Record<DeclarationPriorityReason, string>

function targetLabel(target: MarkupTarget): string {
  const { tagName, attributes } = target.element
  const id = attributes.find(({ name }) => name === 'id')?.value
  const classValue = attributes.find(({ name }) => name === 'class' || name === 'className')?.value

  const classes =
    classValue
      ?.trim()
      .split(/[\t\n\f\r ]+/)
      .filter(Boolean) ?? []

  return tagName + (id ? `#${id}` : '') + classes.map((name) => `.${name}`).join('')
}

function presentCandidate(
  candidate: ContextualDeclarationCandidate,
  ranking: ContextualPropertyRanking,
  kind: Declaration['kind'],
  reason: string,
): Declaration {
  const selector = candidate.kind === 'stylesheet' ? candidate.selector : undefined
  const context =
    candidate.kind === 'stylesheet'
      ? [
          candidate.applicability.association === 'uncertain' &&
          candidate.applicability.selectorMatch === 'match'
            ? 'Selector matches; stylesheet inclusion uncertain'
            : undefined,
          candidate.applicability.conditions.length > 0 ? 'Authored condition' : undefined,
        ]
          .filter(Boolean)
          .join(' · ')
      : undefined

  return {
    id: JSON.stringify([ranking.targetKey, ranking.property, candidate.key]),
    selector: selector?.text ?? 'Inline style',
    property: candidate.declaration.property,
    value: candidate.declaration.value.trim(),
    important: candidate.declaration.important,
    ...(selector?.specificity ? { specificity: selector.specificity.join(',') } : {}),
    kind,
    reason,
    ...(context ? { context } : {}),
    contextualTargetId: ranking.targetKey,
    ...(candidate.kind === 'stylesheet'
      ? { ruleSource: presentSourceLocation(candidate.rule.location) }
      : {}),
    source: presentSourceLocation(candidate.declaration.location),
  }
}

function presentRanking(
  ranking: ContextualPropertyRanking,
  leadingReason = 'Highest priority',
): readonly Declaration[] {
  const declarations: Declaration[] = []
  const established = ranking.status === 'established'
  const overrides = new Map(
    (ranking.establishedOverrides ?? [])
      .filter(({ declarationWide }) => declarationWide)
      .map((override) => [override.candidate.key, override]),
  )
  const presentedOverrides = new Set<string>()

  if (ranking.leading) {
    declarations.push(
      presentCandidate(
        ranking.leading,
        ranking,
        established ? 'leading' : 'neutral',
        established
          ? leadingReason
          : ranking.status === 'conditional'
            ? 'Base declaration'
            : 'Provisional leading declaration',
      ),
    )
  }

  for (const { candidate, reason } of ranking.lowerPriority) {
    const override = overrides.get(candidate.key)

    if (established && candidate.propertyRelationship === 'shorthand' && !override) {
      declarations.push(
        presentCandidate(candidate, ranking, 'neutral', `Lower priority for ${ranking.property}`),
      )
      continue
    }

    declarations.push(
      presentCandidate(
        candidate,
        ranking,
        established || override ? 'lower' : 'neutral',
        established || override
          ? priorityLabels[override?.reason ?? reason]
          : `Provisional — ${priorityLabels[reason]}`,
      ),
    )

    if (override) {
      presentedOverrides.add(candidate.key)
    }
  }

  for (const candidate of ranking.conditional) {
    declarations.push(presentCandidate(candidate, ranking, 'neutral', 'Conditional'))
  }

  for (const candidate of ranking.uncertain) {
    if (presentedOverrides.has(candidate.key)) {
      continue
    }

    const override = overrides.get(candidate.key)

    declarations.push(
      presentCandidate(
        candidate,
        ranking,
        override ? 'lower' : 'neutral',
        override ? priorityLabels[override.reason] : 'Uncertain applicability',
      ),
    )
  }

  for (const candidate of ranking.unsupported) {
    declarations.push(presentCandidate(candidate, ranking, 'neutral', 'Not evaluated'))
  }

  for (const candidate of ranking.excluded) {
    if (
      candidate.kind === 'stylesheet' &&
      candidate.applicability.outcome === 'inactive' &&
      candidate.applicability.selectorMatch !== 'no-match'
    ) {
      declarations.push(presentCandidate(candidate, ranking, 'neutral', 'Inactive stylesheet'))
    }
  }

  return declarations
}

const providerLabels = {
  mdn: 'MDN',
  w3c: 'W3C',
  whatwg: 'WHATWG',
  react: 'React',
  angular: 'Angular',
  vue: 'Vue',
  svelte: 'Svelte',
} as const

function presentPropertyStatus(report: PlaygroundContextualPropertyReport): string | undefined {
  switch (report.ranking.status) {
    case 'established':
      return 'Established priority'
    case 'conditional':
      return 'Conditional'
    case 'uncertain':
      return report.ranking.leading ? 'Provisional' : 'Uncertain'
    case 'unsupported':
      return 'Not evaluated'
    case 'empty':
      return undefined
  }
}

function presentInheritanceSummary(report: PlaygroundContextualPropertyReport): string | undefined {
  if (report.valueResolution) {
    return undefined
  }

  const reasons = report.inheritanceExplanations.flatMap(({ reason }) =>
    reason.family === 'inheritance' ? [reason.code] : [],
  )

  if (reasons.includes('unresolved-value')) {
    return 'Authored color value is unresolved.'
  }

  if (reasons.includes('parent-unavailable') || reasons.includes('parent-uncertain')) {
    return 'Parent styling context is not fully established.'
  }

  if (reasons.includes('explicit-initial')) {
    return 'This declaration requests the initial color.'
  }

  if (reasons.includes('default-inheritance') || reasons.includes('explicit-inheritance')) {
    return 'Color inherits through the authored parent relationship.'
  }

  return undefined
}

function presentValueResolution(
  report: PlaygroundContextualPropertyReport,
): Property['valueResolution'] {
  const resolution = report.valueResolution

  if (!resolution) {
    return undefined
  }

  type Origin = NonNullable<Property['valueResolution']>['origins'][number]

  const origins = new Map<string, Origin>()

  for (const reference of resolution.references) {
    if (reference.status !== 'substituted') {
      continue
    }

    let source: Origin['source']
    let label: string

    switch (reference.source) {
      case 'definition': {
        const terminal = reference.trace.at(-1)
        const location = terminal?.ranking.leading?.declaration.location

        source = location ? presentSourceLocation(location) : undefined
        label = reference.trace.length > 1 ? 'Inherited definition' : 'Custom property definition'

        break
      }

      case 'fallback': {
        const location = reference.reference.fallback?.location

        source = location ? presentSourceLocation(location) : undefined
        label = 'Fallback'

        break
      }

      case 'registration-initial': {
        const registration = reference.registration

        const location =
          registration.status === 'registered' &&
          registration.interpretation.initialValue.kind === 'authored-literal'
            ? registration.interpretation.initialValue.descriptor.location
            : undefined

        source = location ? presentSourceLocation(location) : undefined
        label = 'Registered initial value'

        break
      }
    }

    const id = JSON.stringify([
      reference.reference.name,
      reference.source,
      reference.value,
      source?.documentUri,
      source?.start,
      source?.end,
    ])

    origins.set(id, {
      id,
      name: reference.reference.name,
      label,
      value: reference.value,
      ...(source ? { source } : {}),
    })
  }

  return {
    value: resolution.value,
    origins: [...origins.values()],
  }
}

function presentProperty(name: string, report: PlaygroundContextualPropertyReport): Property {
  const declarations = report.inheritance.length
    ? report.inheritance.flatMap((step, index) => {
        const label =
          step.kind === 'inherit'
            ? 'Inherits color'
            : step.kind === 'initial'
              ? 'Initial color'
              : index > 0
                ? `Inherited from ${step.target.element.tagName}`
                : 'Highest priority'

        return presentRanking(step.ranking, label)
      })
    : presentRanking(report.ranking)

  const valueResolution = presentValueResolution(report)

  const inheritanceExplanations = report.inheritanceExplanations.filter(
    ({ reason }) =>
      !(valueResolution && reason.family === 'inheritance' && reason.code === 'unresolved-value'),
  )

  const summaries = inheritanceExplanations.length
    ? inheritanceExplanations
    : report.explanations.filter(
        ({ reason }) => reason.family === 'ranking' || reason.family === 'ordering-limitation',
      )

  const explanation = summaries.map(formatContextualExplanationEnglish).join(' ')

  const status = presentPropertyStatus(report)
  const summary = presentInheritanceSummary(report)

  const explanations = [...report.explanations, ...inheritanceExplanations].filter((item) => {
    if (isContextualExplanationFamily(item, 'property-relationship')) {
      return item.reason.code !== 'direct' && item.parameters.category !== 'excluded'
    }

    return !(
      (item.reason.family === 'ordering-limitation' &&
        item.reason.code === 'runtime-order-unavailable') ||
      (item.reason.family === 'inheritance' && item.reason.code === 'unresolved-ranking')
    )
  })

  const hasPriorityExplanation = explanations.some(({ reason }) => reason.family === 'priority')

  const hasConditionalPriorityExplanation = explanations.some(
    ({ reason }) =>
      reason.family === 'conditional-priority' &&
      (reason.code === 'importance' ||
        reason.code === 'inline-precedence' ||
        reason.code === 'specificity' ||
        reason.code === 'source-order'),
  )

  const detailExplanations = explanations.filter(({ reason }) => {
    if (reason.family === 'ranking') {
      if (reason.code === 'established' && hasPriorityExplanation) {
        return false
      }

      if (reason.code === 'conditional' && hasConditionalPriorityExplanation) {
        return false
      }
    }

    return !(
      reason.family === 'inheritance' &&
      reason.code === 'authored-declaration' &&
      report.inheritance.length === 1 &&
      report.ranking.status === 'established' &&
      hasPriorityExplanation
    )
  })

  const details = [...new Set(detailExplanations.map(formatContextualExplanationEnglish))]
  const references = new Map<string, NonNullable<Property['references']>[number]>()

  for (const item of explanations) {
    for (const reference of getContextualExplanationEducationalReferences(item)) {
      if (!references.has(reference.id)) {
        const topic = reference.id
          .split('.')
          .slice(1)
          .join(' ')
          .replaceAll('-', ' ')
          .replace(/^css\b/, 'CSS')
          .replace(/^html\b/, 'HTML')
          .replace(/^react\b/, 'React')
          .replace(/^angular\b/, 'Angular')
          .replace(/^vue\b/, 'Vue')
          .replace(/^svelte\b/, 'Svelte')
          .replace(/^web\b/, 'Web')

        const providerLabel = providerLabels[reference.provider]

        references.set(reference.id, {
          id: reference.id,
          label: `${providerLabel} — ${topic}`,
          topic,
          providerLabel,
          url: reference.url,
        })
      }
    }
  }

  return {
    name,
    ...(valueResolution ? { valueResolution } : {}),
    ...(explanation ? { explanation } : {}),
    ...(status ? { status } : {}),
    ...(summary ? { summary } : {}),
    details,
    references: [...references.values()],
    declarations,
  }
}

/**
 * Presents shared contextual analysis without independently determining
 * selector applicability, scope compatibility or cascade priority.
 */
export interface PlaygroundCascadeInspectorTarget extends UiCascadeInspectorTarget {
  readonly properties: readonly Property[]
  readonly authoredNative?: boolean
  readonly nativeTarget?: boolean
  readonly runtimeOrderUnavailableProperties?: readonly string[]
}

export function presentPlaygroundCascade(
  project: PlaygroundAnalysisResult,
  options: ContextualStylesheetOptions = project,
): readonly PlaygroundCascadeInspectorTarget[] {
  return collectPlaygroundContextualTargets(project, options).map((entry) => {
    const { target } = entry

    const source =
      target.element.origin === 'authored'
        ? presentSourceLocation(target.element.startTagLocation ?? target.element.location)
        : undefined

    const propertyReports = getPlaygroundContextualProperties(project, entry)
      .map((name) => {
        const report = inspectPlaygroundContextualProperty(project, entry, name)

        return {
          property: presentProperty(name, report),
          competing:
            report.ranking.lowerPriority.length > 0 ||
            report.inheritance.some(({ ranking }) => ranking.lowerPriority.length > 0),
          unresolvedInline: report.ranking.unresolvedInlineStyles.length > 0,
          runtimeOrderUnavailable: [
            report.ranking,
            ...report.inheritance.map(({ ranking }) => ranking),
          ].some(({ orderLimitations }) =>
            orderLimitations.some(({ reason }) => reason === 'runtime-order-unavailable'),
          ),
        }
      })
      .filter(
        ({ property, unresolvedInline }) => property.declarations.length > 0 || unresolvedInline,
      )
      .toSorted((a, b) => Number(b.competing) - Number(a.competing))

    const properties = propertyReports.map(({ property }) => property)

    const notices = propertyReports.some(({ runtimeOrderUnavailable }) => runtimeOrderUnavailable)
      ? [
          {
            id: 'runtime-order-unavailable',
            title: 'Runtime stylesheet order is unavailable',
            description:
              'Showing authored declarations. Final priority may depend on how stylesheets are loaded at runtime.',
          },
        ]
      : entry.association.moduleStylesheetProfile === 'retained-static-imports'
        ? [
            {
              id: 'retained-static-imports',
              title: 'Assumed static import order',
              description:
                'Priority assumes authored stylesheet imports are retained in their original order. Actual runtime order may differ.',
            },
          ]
        : []

    return {
      id: entry.id,
      label: targetLabel(target),
      authoredNative: target.element.origin === 'authored' && target.element.identity === 'native',
      nativeTarget: target.element.identity === 'native',
      runtimeOrderUnavailableProperties: propertyReports
        .filter(({ runtimeOrderUnavailable }) => runtimeOrderUnavailable)
        .map(({ property }) => property.name),
      ...(entry.parentId === undefined ? {} : { parentId: entry.parentId }),
      ...(source ? { source } : {}),
      notices,
      properties,
    }
  })
}

/**
 * Projects an already analyzed application onto an active source document.
 *
 * Authored native elements retain their complete property evidence.
 * Stylesheet sources retain relevant properties together with all competing
 * declarations, including declarations authored in other documents.
 *
 * This does not evaluate selector matching or recompute cascade priority.
 */
export function focusPlaygroundCascade(
  targets: readonly PlaygroundCascadeInspectorTarget[],
  documentUri: string | undefined,
): readonly PlaygroundCascadeInspectorTarget[] {
  if (documentUri === undefined) {
    return []
  }

  const focused: PlaygroundCascadeInspectorTarget[] = []

  for (const target of targets) {
    if (target.nativeTarget !== true) {
      continue
    }

    if (target.authoredNative === true && target.source?.documentUri === documentUri) {
      focused.push(target)
      continue
    }

    const properties = target.properties.filter(
      ({ declarations, valueResolution }) =>
        declarations.some(({ source }) => source?.documentUri === documentUri) ||
        valueResolution?.origins.some(({ source }) => source?.documentUri === documentUri) === true,
    )

    if (!properties.length) {
      continue
    }

    const runtimeOrderUnavailableProperties =
      target.runtimeOrderUnavailableProperties?.filter((name) =>
        properties.some((property) => property.name === name),
      ) ?? []

    const notices = target.notices?.filter(
      ({ id }) =>
        id !== 'runtime-order-unavailable' || runtimeOrderUnavailableProperties.length > 0,
    )

    focused.push({
      ...target,
      properties,
      runtimeOrderUnavailableProperties,
      ...(notices ? { notices } : {}),
    })
  }

  const visibleIds = new Set(focused.map(({ id }) => id))

  return focused.map((target) => {
    const { parentId, ...root } = target

    return parentId !== undefined && !visibleIds.has(parentId) ? root : target
  })
}

/**
 * Selects an authored inspection target using available declaration evidence.
 * Candidate counts guide discovery without establishing cascade priority.
 */
export function selectPlaygroundCascadeTarget(
  targets: readonly PlaygroundCascadeInspectorTarget[],
  current: string | null,
): string | null {
  if (targets.some(({ id }) => id === current)) {
    return current
  }

  const authoredNativeTargets = targets.filter(
    ({ authoredNative, source, properties }) =>
      authoredNative === true && source !== undefined && properties.length > 0,
  )

  const candidates = authoredNativeTargets.length > 0 ? authoredNativeTargets : targets

  let selected = candidates.find(({ source }) => source) ?? candidates[0]
  let bestScore = 0

  for (const target of candidates) {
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

/**
 * Selects an element using authored source ranges.
 *
 * Inherited declarations do not make a descendant the direct owner
 * of an ancestor's declaration range.
 *
 * Existing selection is preserved when the source position identifies
 * no more specific target, or multiple equally relevant targets.
 */
export function selectPlaygroundCascadeTargetAtSource(
  targets: readonly PlaygroundCascadeInspectorTarget[],
  documentUri: string,
  offset: number,
  current: string | null,
): string | null {
  function contains(source: Declaration['source']): boolean {
    return (
      source !== undefined &&
      source.documentUri === documentUri &&
      source.start <= offset &&
      offset < source.end
    )
  }

  let bestScore = 0
  let matching: PlaygroundCascadeInspectorTarget[] = []

  for (const target of targets) {
    if (target.authoredNative !== true) {
      continue
    }

    let score = contains(target.source) ? 3 : 0

    for (const { declarations } of target.properties) {
      for (const declaration of declarations) {
        if (declaration.contextualTargetId !== target.id) {
          continue
        }

        if (contains(declaration.source)) {
          score = Math.max(score, 2)
        } else if (contains(declaration.ruleSource)) {
          score = Math.max(score, 1)
        }
      }
    }

    if (score > bestScore) {
      bestScore = score
      matching = [target]
    } else if (score > 0 && score === bestScore) {
      matching.push(target)
    }
  }

  return selectPlaygroundCascadeTarget(matching.length ? matching : targets, current)
}
