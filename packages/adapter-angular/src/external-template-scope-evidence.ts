import type { ExternalTemplateReference, SourceDocument, SourceLocation } from '@deansu/contracts'
import type { ClassBindingScope } from './class-binding-scope.js'

export interface ExternalTemplateScopeEvidence {
  readonly reference: ExternalTemplateReference
  readonly scope: ClassBindingScope
}

function sameLocation(left: SourceLocation, right: SourceLocation): boolean {
  return (
    left.uri === right.uri &&
    left.range.start.offset === right.range.start.offset &&
    left.range.end.offset === right.range.end.offset
  )
}

export function createExternalTemplateScopeEvidence() {
  const entries = new WeakMap<SourceDocument, readonly ExternalTemplateScopeEvidence[]>()

  return {
    retain(document: SourceDocument, evidence: readonly ExternalTemplateScopeEvidence[]): void {
      entries.set(document, Object.freeze([...evidence]))
    },

    resolve(document: SourceDocument, reference: ExternalTemplateReference): ClassBindingScope {
      const matches = entries
        .get(document)
        ?.filter(
          ({ reference: candidate }) =>
            candidate.specifier === reference.specifier &&
            sameLocation(candidate.location, reference.location) &&
            sameLocation(candidate.specifierLocation, reference.specifierLocation) &&
            sameLocation(candidate.component, reference.component),
        )

      return matches?.length === 1 ? (matches[0]?.scope ?? 'unknown') : 'unknown'
    },
  }
}

export type ExternalTemplateScopeStore = ReturnType<typeof createExternalTemplateScopeEvidence>
