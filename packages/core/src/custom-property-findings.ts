import type {
  CustomPropertyDefinition,
  CustomPropertyFindings,
  CustomPropertyReference,
} from '@deansu/contracts'

import { mapSnapshotLocation, type SourceLocationMapper } from './snapshot.js'
import { snapshotDeclaration, snapshotStyleContext } from './style-snapshot.js'

export interface CustomPropertyDocumentFindings extends CustomPropertyFindings {
  readonly documentUri: string
}

function snapshotDefinition(
  definition: CustomPropertyDefinition,
  mapLocation?: SourceLocationMapper,
): CustomPropertyDefinition {
  return Object.freeze({
    ...definition,
    location: mapSnapshotLocation(definition.location, mapLocation),
    declaration: snapshotDeclaration(definition.declaration, mapLocation),
    context: snapshotStyleContext(definition.context, mapLocation),
  })
}

function snapshotReference(
  reference: CustomPropertyReference,
  mapLocation?: SourceLocationMapper,
): CustomPropertyReference {
  return Object.freeze({
    ...reference,
    location: mapSnapshotLocation(reference.location, mapLocation),
    functionLocation: mapSnapshotLocation(reference.functionLocation, mapLocation),
    ...(reference.fallback
      ? {
          fallback: Object.freeze({
            ...reference.fallback,
            location: mapSnapshotLocation(reference.fallback.location, mapLocation),
          }),
        }
      : {}),
    declaration: snapshotDeclaration(reference.declaration, mapLocation),
    context: snapshotStyleContext(reference.context, mapLocation),
  })
}

export function snapshotCustomPropertyFindings(
  findings: CustomPropertyFindings,
  mapLocation?: SourceLocationMapper,
): CustomPropertyFindings {
  return Object.freeze({
    definitions: Object.freeze(
      findings.definitions.map((definition) => snapshotDefinition(definition, mapLocation)),
    ),
    references: Object.freeze(
      findings.references.map((reference) => snapshotReference(reference, mapLocation)),
    ),
  })
}

export function createCustomPropertyFindingsSnapshot(
  findings: CustomPropertyDocumentFindings,
): CustomPropertyDocumentFindings {
  return Object.freeze({
    documentUri: findings.documentUri,
    ...snapshotCustomPropertyFindings(findings),
  })
}
