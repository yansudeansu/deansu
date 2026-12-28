import type { SourceLocation, StyleScope } from '@deansu/contracts'
import { getSourceLocationKey } from './style-identity.js'

export type ScopeCompatibility = 'potential' | 'restricted' | 'uncertain'

export interface ClassScopeContext {
  readonly component?: SourceLocation
  readonly shadowRoot?: SourceLocation
  readonly boundaryOwners?: readonly SourceLocation[]
}

function sameOwner(left: SourceLocation, right: SourceLocation): boolean {
  return getSourceLocationKey(left) === getSourceLocationKey(right)
}

/**
 * Evaluates normalized styling scopes against available consumer context.
 *
 * Boundary owners must originate from contextual selector evidence
 * associated with the specific class occurrence being evaluated.
 *
 * A potential relationship does not establish selector applicability.
 */
export function evaluateClassScopeCompatibility(
  scopes: readonly StyleScope[],
  consumer: ClassScopeContext,
): ScopeCompatibility {
  if (scopes.length === 0) {
    return 'uncertain'
  }

  const hasShadowScope = scopes.some((scope) => scope.kind === 'shadow-root')
  let compatibility: ScopeCompatibility = 'potential'

  for (const scope of scopes) {
    switch (scope.kind) {
      case 'global':
        if (consumer.shadowRoot !== undefined) {
          return 'restricted'
        }
        break

      case 'component':
        if (consumer.shadowRoot !== undefined && !hasShadowScope) {
          return 'restricted'
        }

        if (consumer.component === undefined) {
          compatibility = 'uncertain'
        } else if (
          !sameOwner(scope.owner, consumer.component) &&
          !consumer.boundaryOwners?.some((owner) => sameOwner(owner, scope.owner))
        ) {
          return 'restricted'
        }
        break

      case 'shadow-root':
        if (scope.owner === undefined || consumer.shadowRoot === undefined) {
          compatibility = 'uncertain'
        } else if (!sameOwner(scope.owner, consumer.shadowRoot)) {
          return 'restricted'
        }
        break

      case 'css-module':
      case 'css-scope':
      case 'unknown':
        compatibility = 'uncertain'
        break
    }
  }

  return compatibility
}
