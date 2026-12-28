import type {
  AnalysisEvidence,
  ClassDefinition,
  ClassReference,
  ClassReferenceRelationship,
  ComponentReference,
  CustomPropertyDefinition,
  CustomPropertyDependency,
  CustomPropertyReference,
  InlineStyleFinding,
  SelectorBoundary,
  SourceLocation,
  StyleRule,
} from '@deansu/contracts'
import type { AnalysisFindings } from './analysis-findings.js'
import { findComponentStylingResults } from './component-ownership.js'
import type { ProjectAnalysisResult } from './project-analysis.js'
import { evaluateClassScopeCompatibility, type ScopeCompatibility } from './scope-compatibility.js'
import {
  getClassDefinitionKey,
  getCustomPropertyDefinitionKey,
  getCustomPropertyReferenceKey,
  getSourceLocationKey,
} from './style-identity.js'

export interface ComponentConsumption {
  readonly classReferences: readonly ClassReference[]
  readonly componentReferences: readonly ComponentReference[]
  readonly inlineStyles: readonly InlineStyleFinding[]
}

type ComponentConsumptionSource = Pick<AnalysisFindings, 'classes' | 'components' | 'inlineStyles'>

export interface ComponentStylingFindings {
  readonly rules: readonly StyleRule[]
  readonly classDefinitions: readonly ClassDefinition[]
  readonly customPropertyDefinitions: readonly CustomPropertyDefinition[]
  readonly customPropertyReferences: readonly CustomPropertyReference[]
}

export interface ComponentClassRelationship extends ClassReferenceRelationship {
  readonly compatibility: ScopeCompatibility
  readonly boundaries: readonly SelectorBoundary[]
  readonly evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
}

function distinct<T>(findings: readonly T[], getKey: (finding: T) => string): readonly T[] {
  const unique = new Map<string, T>()

  for (const finding of findings) {
    const key = getKey(finding)

    if (!unique.has(key)) {
      unique.set(key, finding)
    }
  }

  return [...unique.values()]
}

function sameLocation(left: SourceLocation, right: SourceLocation): boolean {
  return getSourceLocationKey(left) === getSourceLocationKey(right)
}

function containsLocation(outer: SourceLocation, inner: SourceLocation): boolean {
  return (
    outer.uri === inner.uri &&
    outer.range.start.offset <= inner.range.start.offset &&
    outer.range.end.offset >= inner.range.end.offset
  )
}

/**
 * Collects authored consumption evidence associated with a component.
 *
 * Includes unresolved class references and does not establish
 * runtime component hierarchy or selector applicability.
 */
export function findComponentConsumption(
  findings: ComponentConsumptionSource,
  component: SourceLocation,
): ComponentConsumption {
  function belongsToComponent(owner: SourceLocation | undefined): boolean {
    return owner !== undefined && sameLocation(owner, component)
  }

  return {
    classReferences: findings.classes.references.filter((reference) =>
      belongsToComponent(reference.component),
    ),
    componentReferences: findings.components.references.filter((reference) =>
      belongsToComponent(reference.component),
    ),
    inlineStyles: findings.inlineStyles.filter((style) => belongsToComponent(style.component)),
  }
}

/**
 * Collects distinct normalized styling findings associated with a component.
 *
 * Shared styles retain their original source locations and contextual
 * scopes. Association does not establish exclusive ownership.
 */
export function findComponentStylingFindings(
  source: Parameters<typeof findComponentStylingResults>[0],
  component: SourceLocation,
): ComponentStylingFindings {
  const results = findComponentStylingResults(source, component)

  return {
    rules: distinct(
      results.flatMap(({ rules }) => rules),
      (rule) => JSON.stringify(rule),
    ),
    classDefinitions: distinct(
      results.flatMap(({ classDefinitions }) => classDefinitions),
      getClassDefinitionKey,
    ),
    customPropertyDefinitions: distinct(
      results.flatMap(({ customProperties }) => customProperties?.definitions ?? []),
      getCustomPropertyDefinitionKey,
    ),
    customPropertyReferences: distinct(
      results.flatMap(({ customProperties }) => customProperties?.references ?? []),
      getCustomPropertyReferenceKey,
    ),
  }
}

function findDefinitionBoundaries(
  project: Pick<ProjectAnalysisResult, 'componentStyleBoundaries'>,
  definition: ClassDefinition,
): readonly SelectorBoundary[] {
  const key = getClassDefinitionKey(definition)

  return distinct(
    project.componentStyleBoundaries.flatMap((interpretation) => {
      if (
        !interpretation.result.classDefinitions.some(
          (candidate) => getClassDefinitionKey(candidate) === key,
        )
      ) {
        return []
      }

      return interpretation.findings.boundaries.filter(
        (boundary) =>
          boundary.kind !== 'host' &&
          boundary.kind !== 'host-context' &&
          boundary.argumentLocation !== undefined &&
          sameLocation(boundary.owner, interpretation.component) &&
          sameLocation(boundary.selectorLocation, definition.selectorLocation) &&
          containsLocation(boundary.argumentLocation, definition.location),
      )
    }),
    (boundary) => JSON.stringify(boundary),
  )
}

/**
 * Collects contextual class relationships consumed by a component.
 *
 * Restricted and uncertain relationships remain available as evidence.
 * Compatibility does not establish runtime selector applicability.
 */
export function findComponentClassRelationships(
  project: Pick<ProjectAnalysisResult, 'contextualFindings' | 'componentStyleBoundaries'>,
  component: SourceLocation,
  shadowRoot?: SourceLocation,
): readonly ComponentClassRelationship[] {
  return distinct(project.contextualFindings.classes.relationships, ({ definition, reference }) =>
    JSON.stringify([getClassDefinitionKey(definition), reference]),
  )
    .filter(
      ({ reference }) =>
        reference.component !== undefined && sameLocation(reference.component, component),
    )
    .map((relationship) => {
      const { definition, reference } = relationship
      const boundaries = findDefinitionBoundaries(project, definition)

      const compatibility = evaluateClassScopeCompatibility(definition.scopes, {
        component,
        ...(shadowRoot === undefined ? {} : { shadowRoot }),
        boundaryOwners: boundaries.map(({ owner }) => owner),
      })

      return {
        ...relationship,
        compatibility,
        boundaries,
        evidence: {
          kind: 'inferred',
          reason: 'Matching class names evaluated against available contextual styling scopes',
          locations: [
            definition.location,
            reference.location,
            component,
            ...boundaries.map(({ location }) => location),
          ],
        },
      }
    })
}

/**
 * Collects potential custom property dependencies involving styles
 * associated with a component.
 *
 * Component ownership does not establish custom property inheritance
 * or prevent dependencies across styling boundaries.
 */
export function findComponentCustomPropertyDependencies(
  project: ProjectAnalysisResult,
  component: SourceLocation,
): readonly CustomPropertyDependency[] {
  const styling = findComponentStylingFindings(project, component)

  const definitions = new Set(styling.customPropertyDefinitions.map(getCustomPropertyDefinitionKey))
  const references = new Set(styling.customPropertyReferences.map(getCustomPropertyReferenceKey))

  return project.contextualFindings.customProperties.dependencies.filter(
    ({ definition, reference }) =>
      definitions.has(getCustomPropertyDefinitionKey(definition)) ||
      references.has(getCustomPropertyReferenceKey(reference)),
  )
}
