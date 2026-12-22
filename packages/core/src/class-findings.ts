import type { ClassDefinition, ClassReference } from '@deansu/contracts'

import { snapshotLocation, snapshotProvenance, snapshotScope } from './snapshot.js'

export type NamedClassReference = Extract<ClassReference, { readonly name: string }>

export interface ClassDocumentFindings {
  readonly documentUri: string
  readonly classDefinitions: readonly ClassDefinition[]
  readonly classReferences: readonly ClassReference[]
}

export function snapshotClassDefinition(definition: ClassDefinition): ClassDefinition {
  return Object.freeze({
    ...definition,
    location: snapshotLocation(definition.location),
    selectorLocation: snapshotLocation(definition.selectorLocation),
    scopes: Object.freeze(definition.scopes.map(snapshotScope)),
    provenance: snapshotProvenance(definition.provenance),
  })
}

export function snapshotClassReference(reference: ClassReference): ClassReference {
  return Object.freeze({
    ...reference,
    location: snapshotLocation(reference.location),
    ...(reference.component ? { component: snapshotLocation(reference.component) } : {}),
  })
}

export function createClassFindingsSnapshot(
  findings: ClassDocumentFindings,
): ClassDocumentFindings {
  return Object.freeze({
    documentUri: findings.documentUri,
    classDefinitions: Object.freeze(findings.classDefinitions.map(snapshotClassDefinition)),
    classReferences: Object.freeze(findings.classReferences.map(snapshotClassReference)),
  })
}
