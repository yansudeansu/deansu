import type {
  CustomPropertyDefinition,
  CustomPropertyDependency,
  CustomPropertyReference,
  StyleDeclaration,
} from '@deansu/contracts'

import {
  createCustomPropertyFindingsSnapshot,
  type CustomPropertyDocumentFindings,
} from './custom-property-findings.js'
import { findByName, replaceNameIndex, type NameIndex } from './name-index.js'

export interface CustomPropertyIndex {
  readonly size: number

  readonly register: (findings: CustomPropertyDocumentFindings) => void
  readonly get: (uri: string) => CustomPropertyDocumentFindings | undefined
  readonly has: (uri: string) => boolean
  readonly remove: (uri: string) => boolean
  readonly list: () => readonly CustomPropertyDocumentFindings[]

  readonly findDefinitions: (name: string) => readonly CustomPropertyDefinition[]
  readonly findReferences: (name: string) => readonly CustomPropertyReference[]

  /**
   * Finds references occurring within a declaration value.
   */
  readonly findReferencesInDeclaration: (
    declaration: StyleDeclaration,
  ) => readonly CustomPropertyReference[]

  /**
   * Finds references occurring within the definition's declaration value.
   */
  readonly findReferencesInDefinition: (
    definition: CustomPropertyDefinition,
  ) => readonly CustomPropertyReference[]

  readonly findDependenciesForReference: (
    reference: CustomPropertyReference,
  ) => readonly CustomPropertyDependency[]

  /**
   * Finds potential consumers of the supplied definition.
   */
  readonly findDependenciesForDefinition: (
    definition: CustomPropertyDefinition,
  ) => readonly CustomPropertyDependency[]

  /**
   * Finds references without an indexed definition of the same name.
   *
   * The presence of a candidate definition does not establish applicability.
   */
  readonly findPotentiallyUnresolvedReferences: () => readonly CustomPropertyReference[]
}

export function getDeclarationKey(declaration: StyleDeclaration): string {
  const { uri, range } = declaration.location

  return JSON.stringify([uri, range.start.offset, range.end.offset, declaration.property])
}

function createDependency(
  reference: CustomPropertyReference,
  definition: CustomPropertyDefinition,
): CustomPropertyDependency {
  return {
    reference,
    definition,
    evidence: {
      kind: 'inferred',
      reason: 'Potential custom property dependency based on a shared property name',
      locations: [reference.location, definition.location],
    },
  }
}

export function createCustomPropertyIndex(): CustomPropertyIndex {
  const documents = new Map<string, CustomPropertyDocumentFindings>()
  const definitions: NameIndex<CustomPropertyDefinition> = new Map()
  const references: NameIndex<CustomPropertyReference> = new Map()
  const referencesByDeclaration: NameIndex<CustomPropertyReference> = new Map()

  function replaceReferences(
    uri: string,
    previous: readonly CustomPropertyReference[],
    next: readonly CustomPropertyReference[],
  ): void {
    replaceNameIndex(references, uri, previous, next)

    replaceNameIndex(referencesByDeclaration, uri, previous, next, (reference) =>
      getDeclarationKey(reference.declaration),
    )
  }

  function findReferencesInDeclaration(
    declaration: StyleDeclaration,
  ): readonly CustomPropertyReference[] {
    return findByName(referencesByDeclaration, getDeclarationKey(declaration))
  }

  return {
    get size() {
      return documents.size
    },

    register(findings) {
      const snapshot = createCustomPropertyFindingsSnapshot(findings)
      const previous = documents.get(snapshot.documentUri)

      replaceNameIndex(
        definitions,
        snapshot.documentUri,
        previous?.definitions ?? [],
        snapshot.definitions,
      )

      replaceReferences(snapshot.documentUri, previous?.references ?? [], snapshot.references)

      documents.set(snapshot.documentUri, snapshot)
    },

    get: (uri) => documents.get(uri),

    has: (uri) => documents.has(uri),

    remove(uri) {
      const previous = documents.get(uri)

      if (!previous) {
        return false
      }

      replaceNameIndex(definitions, uri, previous.definitions, [])
      replaceReferences(uri, previous.references, [])

      return documents.delete(uri)
    },

    list: () => [...documents.values()],

    findDefinitions: (name) => findByName(definitions, name),

    findReferences: (name) => findByName(references, name),

    findReferencesInDeclaration,

    findReferencesInDefinition: (definition) => findReferencesInDeclaration(definition.declaration),

    findDependenciesForReference: (reference) =>
      findByName(definitions, reference.name).map((definition) =>
        createDependency(reference, definition),
      ),

    findDependenciesForDefinition: (definition) =>
      findByName(references, definition.name).map((reference) =>
        createDependency(reference, definition),
      ),

    findPotentiallyUnresolvedReferences: () =>
      [...documents.values()].flatMap((document) =>
        document.references.filter((reference) => !definitions.has(reference.name)),
      ),
  }
}
