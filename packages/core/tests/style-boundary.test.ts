import type { ClassDefinition, SelectorBoundary, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  createClassIndex,
  findPotentialBoundaryRelationships,
  type NamedClassReference,
} from '../src/index.js'

const parentUri = 'file:///Parent.vue'
const childUri = 'file:///Child.vue'

function location(uri: string, start: number, end: number): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

const owner = location(parentUri, 0, 500)
const childOwner = location(childUri, 0, 300)
const selectorLocation = location(parentUri, 100, 119)
const argumentLocation = location(parentUri, 112, 118)

const boundary: SelectorBoundary = {
  kind: 'deep',
  framework: 'vue',
  owner,
  selectorLocation,
  location: location(parentUri, 106, 119),
  argumentLocation,
  evidence: {
    kind: 'inferred',
    reason: 'Potential styling boundary',
    locations: [owner, argumentLocation],
  },
}

const definition: ClassDefinition = {
  name: 'label',
  location: argumentLocation,
  selectorLocation,
  scopes: [{ kind: 'component', owner }],
  provenance: { kind: 'authored' },
}

const reference: NamedClassReference = {
  kind: 'static',
  name: 'label',
  location: location(childUri, 20, 25),
  component: childOwner,
}

function createIndex(
  definitions: readonly ClassDefinition[] = [definition],
  references: readonly NamedClassReference[] = [reference],
) {
  const index = createClassIndex()

  index.register({
    documentUri: parentUri,
    classDefinitions: definitions,
    classReferences: [],
  })

  index.register({
    documentUri: childUri,
    classDefinitions: [],
    classReferences: references,
  })

  return index
}

describe('findPotentialBoundaryRelationships', () => {
  it.each(['deep', 'global', 'slotted'] as const)(
    'preserves inferred relationships for %s boundaries',
    (kind) => {
      const index = createIndex()
      const currentBoundary = { ...boundary, kind }

      expect(findPotentialBoundaryRelationships(index, [currentBoundary])).toEqual([
        {
          definition,
          reference,
          boundary: currentBoundary,
          evidence: {
            kind: 'inferred',
            reason: expect.any(String),
            locations: [
              owner,
              boundary.location,
              definition.location,
              childOwner,
              reference.location,
            ],
          },
        },
      ])
    },
  )

  it.each(['host', 'host-context'] as const)(
    'does not infer cross-component relationships for %s boundaries',
    (kind) => {
      const currentBoundary: SelectorBoundary = {
        ...boundary,
        kind,
        framework: 'angular',
      }

      expect(findPotentialBoundaryRelationships(createIndex(), [currentBoundary])).toEqual([])
    },
  )

  it('returns no relationships without boundaries', () => {
    expect(findPotentialBoundaryRelationships(createIndex(), [])).toEqual([])
  })

  it('ignores boundaries without argument locations', () => {
    const withoutArgument: SelectorBoundary = {
      kind: boundary.kind,
      framework: boundary.framework,
      owner: boundary.owner,
      selectorLocation: boundary.selectorLocation,
      location: boundary.location,
      evidence: boundary.evidence,
    }

    expect(findPotentialBoundaryRelationships(createIndex(), [withoutArgument])).toEqual([])
  })

  it('ignores boundaries without indexed source documents', () => {
    expect(findPotentialBoundaryRelationships(createClassIndex(), [boundary])).toEqual([])
  })

  it('excludes class occurrences outside the boundary argument', () => {
    const outerDefinition: ClassDefinition = {
      ...definition,
      location: location(parentUri, 100, 105),
    }

    expect(findPotentialBoundaryRelationships(createIndex([outerDefinition]), [boundary])).toEqual(
      [],
    )
  })

  it('excludes partially overlapping class occurrences', () => {
    const overlappingDefinition: ClassDefinition = {
      ...definition,
      location: location(parentUri, 110, 115),
    }

    expect(
      findPotentialBoundaryRelationships(createIndex([overlappingDefinition]), [boundary]),
    ).toEqual([])
  })

  it('excludes occurrences from other selectors', () => {
    const otherDefinition: ClassDefinition = {
      ...definition,
      selectorLocation: location(parentUri, 90, 130),
    }

    expect(findPotentialBoundaryRelationships(createIndex([otherDefinition]), [boundary])).toEqual(
      [],
    )
  })

  it('excludes occurrences from other source documents', () => {
    const otherDefinition: ClassDefinition = {
      ...definition,
      location: location(childUri, 112, 118),
    }

    expect(findPotentialBoundaryRelationships(createIndex([otherDefinition]), [boundary])).toEqual(
      [],
    )
  })

  it('excludes references belonging to the same component', () => {
    const index = createIndex([definition], [])

    index.register({
      documentUri: parentUri,
      classDefinitions: [definition],
      classReferences: [
        {
          ...reference,
          location: location(parentUri, 20, 25),
          component: location(parentUri, 0, 500),
        },
      ],
    })

    expect(findPotentialBoundaryRelationships(index, [boundary])).toEqual([])
  })

  it('excludes references without known component ownership', () => {
    const unowned: NamedClassReference = {
      kind: 'static',
      name: reference.name,
      location: reference.location,
    }

    expect(
      findPotentialBoundaryRelationships(createIndex([definition], [unowned]), [boundary]),
    ).toEqual([])
  })

  it('excludes references with different class names', () => {
    const unrelated: NamedClassReference = {
      ...reference,
      name: 'Label',
    }

    expect(
      findPotentialBoundaryRelationships(createIndex([definition], [unrelated]), [boundary]),
    ).toEqual([])
  })

  it('preserves possible class references as inferred relationships', () => {
    const possible: NamedClassReference = {
      ...reference,
      kind: 'possible',
    }

    expect(
      findPotentialBoundaryRelationships(createIndex([definition], [possible]), [boundary]),
    ).toMatchObject([
      {
        reference: possible,
        evidence: { kind: 'inferred' },
      },
    ])
  })

  it('preserves distinct matching reference occurrences', () => {
    const second: NamedClassReference = {
      ...reference,
      location: location(childUri, 40, 45),
    }

    const relationships = findPotentialBoundaryRelationships(
      createIndex([definition], [reference, second]),
      [boundary],
    )

    expect(relationships.map((entry) => entry.reference)).toEqual([reference, second])
  })

  it('preserves ordinary name-based relationship evidence', () => {
    const index = createIndex()

    expect(findPotentialBoundaryRelationships(index, [boundary])).toMatchObject([
      { evidence: { kind: 'inferred' } },
    ])

    expect(index.findRelationshipsForDefinition(definition)).toMatchObject([
      { evidence: { kind: 'source' } },
    ])
  })

  it('uses current references after document replacement', () => {
    const index = createIndex()

    expect(findPotentialBoundaryRelationships(index, [boundary])).toHaveLength(1)

    index.register({
      documentUri: childUri,
      classDefinitions: [],
      classReferences: [{ ...reference, name: 'other' }],
    })

    expect(findPotentialBoundaryRelationships(index, [boundary])).toEqual([])
  })

  it('uses current definitions after document replacement', () => {
    const index = createIndex()

    index.register({
      documentUri: parentUri,
      classDefinitions: [],
      classReferences: [],
    })

    expect(findPotentialBoundaryRelationships(index, [boundary])).toEqual([])
  })

  it.each([parentUri, childUri])('removes relationships when %s is removed', (uri) => {
    const index = createIndex()

    expect(findPotentialBoundaryRelationships(index, [boundary])).toHaveLength(1)

    index.remove(uri)

    expect(findPotentialBoundaryRelationships(index, [boundary])).toEqual([])
  })
})
