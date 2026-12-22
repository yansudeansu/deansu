import type { ClassDefinition, ClassReference, ClassReferenceRelationship } from '@deansu/contracts'

import {
  createClassFindingsSnapshot,
  type ClassDocumentFindings,
  type NamedClassReference,
} from './class-findings.js'

type NameIndex<T> = Map<string, Map<string, readonly T[]>>

export interface ClassIndex {
  readonly size: number
  readonly register: (findings: ClassDocumentFindings) => void
  readonly get: (uri: string) => ClassDocumentFindings | undefined
  readonly has: (uri: string) => boolean
  readonly remove: (uri: string) => boolean
  readonly list: () => readonly ClassDocumentFindings[]
  readonly findDefinitions: (name: string) => readonly ClassDefinition[]
  readonly findReferences: (name: string) => readonly NamedClassReference[]
  readonly findRelationshipsForDefinition: (
    definition: ClassDefinition,
  ) => readonly ClassReferenceRelationship[]
  readonly findRelationshipsForReference: (
    reference: ClassReference,
  ) => readonly ClassReferenceRelationship[]
}

function getNamedReferences(references: readonly ClassReference[]): readonly NamedClassReference[] {
  return references.filter((reference) => reference.kind !== 'unresolved')
}

function replaceNameIndex<T extends { readonly name: string }>(
  index: NameIndex<T>,
  uri: string,
  previous: readonly T[],
  next: readonly T[],
): void {
  const groups = Map.groupBy(next, (finding) => finding.name)
  const affectedNames = new Set([...previous.map((finding) => finding.name), ...groups.keys()])

  affectedNames.forEach((name) => {
    const documents = index.get(name) ?? new Map<string, readonly T[]>()
    const findings = groups.get(name)

    if (findings) {
      documents.set(uri, findings)
    } else {
      documents.delete(uri)
    }

    if (documents.size === 0) {
      index.delete(name)
    } else {
      index.set(name, documents)
    }
  })
}

function findByName<T>(index: NameIndex<T>, name: string): readonly T[] {
  const documents = index.get(name)

  return documents ? [...documents.values()].flat() : []
}

function createRelationship(
  definition: ClassDefinition,
  reference: NamedClassReference,
): ClassReferenceRelationship {
  const confirmedSource = definition.provenance.kind === 'authored' && reference.kind === 'static'

  return {
    definition,
    reference,
    evidence: {
      kind: confirmedSource ? 'source' : 'inferred',
      reason: confirmedSource
        ? 'Authored class selector and static reference share the same class name'
        : 'Potential class relationship based on a shared class name',
      locations: [definition.location, reference.location],
    },
  }
}

export function createClassIndex(): ClassIndex {
  const documents = new Map<string, ClassDocumentFindings>()
  const definitions: NameIndex<ClassDefinition> = new Map()
  const references: NameIndex<NamedClassReference> = new Map()

  return {
    get size() {
      return documents.size
    },

    register(findings) {
      const snapshot = createClassFindingsSnapshot(findings)
      const previous = documents.get(snapshot.documentUri)

      replaceNameIndex(
        definitions,
        snapshot.documentUri,
        previous?.classDefinitions ?? [],
        snapshot.classDefinitions,
      )

      replaceNameIndex(
        references,
        snapshot.documentUri,
        getNamedReferences(previous?.classReferences ?? []),
        getNamedReferences(snapshot.classReferences),
      )

      documents.set(snapshot.documentUri, snapshot)
    },

    get: (uri) => documents.get(uri),

    has: (uri) => documents.has(uri),

    remove(uri) {
      const previous = documents.get(uri)

      if (!previous) {
        return false
      }

      replaceNameIndex(definitions, uri, previous.classDefinitions, [])

      replaceNameIndex(references, uri, getNamedReferences(previous.classReferences), [])

      return documents.delete(uri)
    },

    list: () => [...documents.values()],

    findDefinitions: (name) => findByName(definitions, name),

    findReferences: (name) => findByName(references, name),

    findRelationshipsForDefinition: (definition) =>
      findByName(references, definition.name).map((reference) =>
        createRelationship(definition, reference),
      ),

    findRelationshipsForReference: (reference) =>
      reference.kind === 'unresolved'
        ? []
        : findByName(definitions, reference.name).map((definition) =>
            createRelationship(definition, reference),
          ),
  }
}
