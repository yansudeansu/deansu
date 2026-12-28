import type { ComponentDeclaration, SourceLocation, StylingAnalysisResult } from '@deansu/contracts'
import type { EmbeddedStyleAnalysis } from './embedded-style-analysis.js'
import type { ExternalStyleAnalysis } from './external-style-analysis.js'
import type { ExternalTemplateAnalysis } from './external-template-analysis.js'
import type { ImportedStyleAnalysis } from './imported-style-analysis.js'
import type { ProjectAnalysisResult } from './project-analysis.js'
import { getSourceLocationKey, getStylingFindingsKey } from './style-identity.js'

export interface ComponentResources {
  readonly embeddedStyles: readonly EmbeddedStyleAnalysis[]
  readonly externalStyles: readonly ExternalStyleAnalysis[]
  readonly importedStyles: readonly ImportedStyleAnalysis[]
  readonly externalTemplates: readonly ExternalTemplateAnalysis[]
}

type ComponentResourceSource = Pick<
  ProjectAnalysisResult,
  'embeddedStyles' | 'externalStyles' | 'importedStyles' | 'externalTemplates'
> &
  Partial<Pick<ProjectAnalysisResult, 'effectiveEmbeddedStyles'>>

/**
 * Creates a lookup of component declarations by their authored source identity.
 */
export function createComponentLookup(
  declarations: readonly ComponentDeclaration[],
): ReadonlyMap<string, ComponentDeclaration> {
  const components = new Map<string, ComponentDeclaration>()

  for (const declaration of declarations) {
    components.set(getSourceLocationKey(declaration.location), declaration)
  }

  return components
}

/**
 * Resolves an explicitly supplied component owner without inferring
 * ownership from document membership or source range containment.
 */
export function resolveComponentOwner(
  components: ReadonlyMap<string, ComponentDeclaration>,
  owner: SourceLocation | undefined,
): ComponentDeclaration | undefined {
  return owner === undefined ? undefined : components.get(getSourceLocationKey(owner))
}

/**
 * Collects resource analyses explicitly associated with a component.
 *
 * Resource associations do not establish exclusive ownership,
 * styling scope applicability or runtime component relationships.
 */
export function findComponentResources(
  source: ComponentResourceSource,
  component: SourceLocation,
): ComponentResources {
  const key = getSourceLocationKey(component)

  function belongsToComponent(owner: SourceLocation | undefined): boolean {
    return owner !== undefined && getSourceLocationKey(owner) === key
  }

  return {
    embeddedStyles: (source.effectiveEmbeddedStyles ?? source.embeddedStyles).filter(({ block }) =>
      belongsToComponent(block.component),
    ),
    externalStyles: source.externalStyles.filter(({ reference }) =>
      belongsToComponent(reference.component),
    ),
    importedStyles: source.importedStyles.filter(({ origin }) =>
      belongsToComponent(
        origin.kind === 'embedded' ? origin.block.component : origin.reference.component,
      ),
    ),
    externalTemplates: source.externalTemplates.filter(({ reference }) =>
      belongsToComponent(reference.component),
    ),
  }
}

/**
 * Collects distinct successful or recovered styling interpretations
 * associated with a component through its authored resources.
 *
 * Equivalent interpretations are returned once. Individual resource
 * occurrences remain available through findComponentResources.
 */
export function findComponentStylingResults(
  source: ComponentResourceSource,
  component: SourceLocation,
): readonly StylingAnalysisResult[] {
  const resources = findComponentResources(source, component)
  const interpretations = new Map<string, StylingAnalysisResult>()

  for (const { result } of [
    ...resources.embeddedStyles,
    ...resources.externalStyles,
    ...resources.importedStyles,
  ]) {
    if (result.status === 'failed') {
      continue
    }

    const key = getStylingFindingsKey(result)

    if (!interpretations.has(key)) {
      interpretations.set(key, result)
    }
  }

  return [...interpretations.values()]
}
