import type {
  ClassDefinition,
  CustomPropertyDefinition,
  CustomPropertyReference,
  SourceLocation,
  StyleDeclaration,
  StyleScope,
  StyleSelector,
  StylingAnalysisResult,
} from '@deansu/contracts'

/**
 * Identifies an authored source range independently of its interpretation.
 */
export function getSourceLocationKey(location: SourceLocation): string {
  return JSON.stringify([location.uri, location.range.start.offset, location.range.end.offset])
}

/**
 * Identifies normalized selector evidence independently of object identity.
 */
export function getStyleSelectorKey(selector: StyleSelector): string {
  return JSON.stringify(selector)
}

function getScopeIdentity(scope: StyleScope): readonly unknown[] {
  switch (scope.kind) {
    case 'global':
    case 'unknown':
      return [scope.kind]

    case 'component':
      return [scope.kind, getSourceLocationKey(scope.owner)]

    case 'css-module':
      return [scope.kind, scope.moduleUri]

    case 'css-scope':
      return [scope.kind, scope.text, getSourceLocationKey(scope.location)]

    case 'shadow-root':
      return [scope.kind, scope.owner ? getSourceLocationKey(scope.owner) : null]
  }
}

/**
 * Identifies an ordered sequence of normalized styling scopes.
 *
 * Equal identities do not establish equivalent runtime applicability.
 */
export function getStyleScopesKey(scopes: readonly StyleScope[]): string {
  return JSON.stringify(scopes.map(getScopeIdentity))
}

/**
 * Identifies a declaration within its original source document.
 */
export function getDeclarationSourceKey(declaration: StyleDeclaration): string {
  return JSON.stringify([getSourceLocationKey(declaration.location), declaration.property])
}

/**
 * Distinguishes contextual interpretations of an authored declaration.
 */
export function getContextualDeclarationKey(
  declaration: StyleDeclaration,
  scopes: readonly StyleScope[],
): string {
  return JSON.stringify([getDeclarationSourceKey(declaration), getStyleScopesKey(scopes)])
}

/**
 * Identifies a declaration within one contextual stylesheet occurrence.
 *
 * Repeated imports and inclusions retain distinct identities while
 * preserving their original authored source location.
 *
 * Occurrence keys identify an analysis snapshot, not persistent edit history.
 */
export function getDeclarationOccurrenceKey(
  declaration: StyleDeclaration,
  scopes: readonly StyleScope[],
  occurrenceKey: string,
): string {
  return JSON.stringify([occurrenceKey, getContextualDeclarationKey(declaration, scopes)])
}

/**
 * Identifies equivalent normalized styling interpretations independently
 * of diagnostics and resource discovery metadata.
 */
export function getStylingFindingsKey(result: StylingAnalysisResult): string {
  return JSON.stringify([
    result.documentUri,
    result.rules,
    result.classDefinitions,
    result.customProperties,
    result.customPropertyRegistrations,
  ])
}

/**
 * Identifies a class definition within its contextual styling scopes.
 */
export function getClassDefinitionKey(definition: ClassDefinition): string {
  return JSON.stringify([
    definition.name,
    getSourceLocationKey(definition.location),
    getSourceLocationKey(definition.selectorLocation),
    getStyleScopesKey(definition.scopes),
    definition.provenance,
  ])
}

/**
 * Identifies a contextual custom property definition.
 */
export function getCustomPropertyDefinitionKey(definition: CustomPropertyDefinition): string {
  return JSON.stringify([
    definition.name,
    getSourceLocationKey(definition.location),
    getContextualDeclarationKey(definition.declaration, definition.context.scopes),
    definition.context,
    definition.declaration,
  ])
}

/**
 * Identifies a contextual custom property reference.
 */
export function getCustomPropertyReferenceKey(reference: CustomPropertyReference): string {
  return JSON.stringify([
    reference.name,
    getSourceLocationKey(reference.location),
    getSourceLocationKey(reference.functionLocation),
    getContextualDeclarationKey(reference.declaration, reference.context.scopes),
    reference.context,
    reference.declaration,
  ])
}
