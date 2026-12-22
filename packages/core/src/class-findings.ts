import type {
  ClassDefinition,
  ClassReference,
  SourceLocation,
  StyleProvenance,
  StyleScope,
} from '@deansu/contracts'

export type NamedClassReference = Extract<ClassReference, { readonly name: string }>

export interface ClassDocumentFindings {
  readonly documentUri: string
  readonly classDefinitions: readonly ClassDefinition[]
  readonly classReferences: readonly ClassReference[]
}

function snapshotLocation(location: SourceLocation): SourceLocation {
  return Object.freeze({
    uri: location.uri,
    range: Object.freeze({
      start: Object.freeze({ ...location.range.start }),
      end: Object.freeze({ ...location.range.end }),
    }),
  })
}

function snapshotScope(scope: StyleScope): StyleScope {
  switch (scope.kind) {
    case 'component':
      return Object.freeze({
        ...scope,
        owner: snapshotLocation(scope.owner),
      })

    case 'css-scope':
      return Object.freeze({
        ...scope,
        location: snapshotLocation(scope.location),
      })

    case 'shadow-root':
      return Object.freeze({
        ...scope,
        ...(scope.owner ? { owner: snapshotLocation(scope.owner) } : {}),
      })

    case 'global':
    case 'css-module':
    case 'unknown':
      return Object.freeze({ ...scope })
  }
}

function snapshotProvenance(provenance: StyleProvenance): StyleProvenance {
  if (provenance.kind === 'generated') {
    return Object.freeze({
      ...provenance,
      originalLocations: Object.freeze(provenance.originalLocations.map(snapshotLocation)),
    })
  }

  return Object.freeze({ ...provenance })
}

function snapshotDefinition(definition: ClassDefinition): ClassDefinition {
  return Object.freeze({
    ...definition,
    location: snapshotLocation(definition.location),
    selectorLocation: snapshotLocation(definition.selectorLocation),
    scopes: Object.freeze(definition.scopes.map(snapshotScope)),
    provenance: snapshotProvenance(definition.provenance),
  })
}

function snapshotReference(reference: ClassReference): ClassReference {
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
    classDefinitions: Object.freeze(findings.classDefinitions.map(snapshotDefinition)),
    classReferences: Object.freeze(findings.classReferences.map(snapshotReference)),
  })
}
