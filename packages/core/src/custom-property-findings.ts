import type {
  CustomPropertyDefinition,
  CustomPropertyFindings,
  CustomPropertyReference,
} from '@deansu/contracts'

import { snapshotLocation } from './snapshot.js'
import { snapshotDeclaration, snapshotStyleContext } from './style-snapshot.js'

export interface CustomPropertyDocumentFindings extends CustomPropertyFindings {
  readonly documentUri: string
}

function snapshotDefinition(definition: CustomPropertyDefinition): CustomPropertyDefinition {
  return Object.freeze({
    ...definition,
    location: snapshotLocation(definition.location),
    declaration: snapshotDeclaration(definition.declaration),
    context: snapshotStyleContext(definition.context),
  })
}

function snapshotReference(reference: CustomPropertyReference): CustomPropertyReference {
  return Object.freeze({
    ...reference,
    location: snapshotLocation(reference.location),
    functionLocation: snapshotLocation(reference.functionLocation),
    ...(reference.fallback
      ? {
          fallback: Object.freeze({
            ...reference.fallback,
            location: snapshotLocation(reference.fallback.location),
          }),
        }
      : {}),
    declaration: snapshotDeclaration(reference.declaration),
    context: snapshotStyleContext(reference.context),
  })
}

export function snapshotCustomPropertyFindings(
  findings: CustomPropertyFindings,
): CustomPropertyFindings {
  return Object.freeze({
    definitions: Object.freeze(findings.definitions.map(snapshotDefinition)),
    references: Object.freeze(findings.references.map(snapshotReference)),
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
