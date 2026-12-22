import type {
  CustomPropertyContext,
  CustomPropertyDefinition,
  CustomPropertyFindings,
  CustomPropertyReference,
  StyleDeclaration,
  StyleSelector,
} from '@deansu/contracts'

import { snapshotLocation, snapshotProvenance, snapshotScope } from './snapshot.js'

export interface CustomPropertyDocumentFindings extends CustomPropertyFindings {
  readonly documentUri: string
}

function snapshotDeclaration(declaration: StyleDeclaration): StyleDeclaration {
  return Object.freeze({
    ...declaration,
    location: snapshotLocation(declaration.location),
    ...(declaration.propertyLocation
      ? { propertyLocation: snapshotLocation(declaration.propertyLocation) }
      : {}),
    ...(declaration.valueLocation
      ? { valueLocation: snapshotLocation(declaration.valueLocation) }
      : {}),
    provenance: snapshotProvenance(declaration.provenance),
  })
}

function snapshotSelector(selector: StyleSelector): StyleSelector {
  return Object.freeze({
    ...selector,
    location: snapshotLocation(selector.location),
    provenance: snapshotProvenance(selector.provenance),
    ...(selector.specificity
      ? {
          specificity: Object.freeze([
            selector.specificity[0],
            selector.specificity[1],
            selector.specificity[2],
          ] as const),
        }
      : {}),
    ...(selector.subject ? { subject: Object.freeze({ ...selector.subject }) } : {}),
  })
}

function snapshotContext(context: CustomPropertyContext): CustomPropertyContext {
  return Object.freeze({
    ...context,
    selectors: Object.freeze(context.selectors.map(snapshotSelector)),
    conditions: Object.freeze(
      context.conditions.map((condition) =>
        Object.freeze({
          ...condition,
          location: snapshotLocation(condition.location),
        }),
      ),
    ),
    scopes: Object.freeze(context.scopes.map(snapshotScope)),
    location: snapshotLocation(context.location),
    ...(context.layers
      ? {
          layers: Object.freeze(
            context.layers.map((layer) =>
              Object.freeze({
                ...layer,
                location: snapshotLocation(layer.location),
              }),
            ),
          ),
        }
      : {}),
    ...(context.nesting
      ? {
          nesting: Object.freeze(
            context.nesting.map((nesting) =>
              Object.freeze({
                selectors: Object.freeze(nesting.selectors.map(snapshotSelector)),
                location: snapshotLocation(nesting.location),
              }),
            ),
          ),
        }
      : {}),
  })
}

function snapshotDefinition(definition: CustomPropertyDefinition): CustomPropertyDefinition {
  return Object.freeze({
    ...definition,
    location: snapshotLocation(definition.location),
    declaration: snapshotDeclaration(definition.declaration),
    context: snapshotContext(definition.context),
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
    context: snapshotContext(reference.context),
  })
}

export function createCustomPropertyFindingsSnapshot(
  findings: CustomPropertyDocumentFindings,
): CustomPropertyDocumentFindings {
  return Object.freeze({
    documentUri: findings.documentUri,
    definitions: Object.freeze(findings.definitions.map(snapshotDefinition)),
    references: Object.freeze(findings.references.map(snapshotReference)),
  })
}
