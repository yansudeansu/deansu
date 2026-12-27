import type { SourceLocation, StyleDeclaration, StyleScope } from '@deansu/contracts'

/**
 * Identifies an authored source range independently of its interpretation.
 */
export function getSourceLocationKey(location: SourceLocation): string {
  return JSON.stringify([location.uri, location.range.start.offset, location.range.end.offset])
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
