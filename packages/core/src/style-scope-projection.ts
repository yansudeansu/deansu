import type { StyleScope, StylingAnalysisResult } from '@deansu/contracts'
import { snapshotStylingResult } from './analysis-snapshot.js'

function composeScopes(
  outer: readonly StyleScope[],
  inner: readonly StyleScope[],
): readonly StyleScope[] {
  const scopes = [...outer, ...inner]
  const boundaries = scopes.filter((scope) => scope.kind !== 'global')

  if (boundaries.length > 0) {
    return boundaries
  }

  return scopes.length > 0 ? [{ kind: 'global' }] : []
}

/**
 * Projects additional styling scopes onto normalized findings
 * without changing their source document or authored locations.
 */
export function projectStylingScopes(
  result: StylingAnalysisResult,
  outerScopes: readonly StyleScope[],
): StylingAnalysisResult {
  const scopes = (inner: readonly StyleScope[]) => composeScopes(outerScopes, inner)

  return snapshotStylingResult({
    ...result,
    rules: result.rules.map((rule) => ({
      ...rule,
      scopes: scopes(rule.scopes),
    })),
    classDefinitions: result.classDefinitions.map((definition) => ({
      ...definition,
      scopes: scopes(definition.scopes),
    })),
    ...(result.customProperties
      ? {
          customProperties: {
            definitions: result.customProperties.definitions.map((definition) => ({
              ...definition,
              context: {
                ...definition.context,
                scopes: scopes(definition.context.scopes),
              },
            })),
            references: result.customProperties.references.map((reference) => ({
              ...reference,
              context: {
                ...reference.context,
                scopes: scopes(reference.context.scopes),
              },
            })),
          },
        }
      : {}),
  })
}
