import type { ClassDefinition, ClassReference } from '@deansu/contracts'

import {
  mapSnapshotLocation,
  snapshotLocation,
  snapshotProvenance,
  snapshotScope,
  type SourceLocationMapper,
} from './snapshot.js'

export type NamedClassReference = Extract<ClassReference, { readonly name: string }>

export interface ClassDocumentFindings {
  readonly documentUri: string
  readonly classDefinitions: readonly ClassDefinition[]
  readonly classReferences: readonly ClassReference[]
}

export function snapshotClassDefinition(
  definition: ClassDefinition,
  mapLocation?: SourceLocationMapper,
): ClassDefinition {
  return Object.freeze({
    ...definition,
    location: mapSnapshotLocation(definition.location, mapLocation),
    selectorLocation: mapSnapshotLocation(definition.selectorLocation, mapLocation),
    scopes: Object.freeze(definition.scopes.map((scope) => snapshotScope(scope, mapLocation))),
    provenance: snapshotProvenance(definition.provenance, mapLocation),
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
    classDefinitions: Object.freeze(
      findings.classDefinitions.map((definition) => snapshotClassDefinition(definition)),
    ),
    classReferences: Object.freeze(findings.classReferences.map(snapshotClassReference)),
  })
}
