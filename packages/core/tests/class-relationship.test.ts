import type { ClassDefinition, ClassReference, StyleProvenance } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { createClassIndex, type NamedClassReference } from '../src/index.js'

const stylesUri = 'file:///styles.css'
const htmlUri = 'file:///index.html'

function createLocation(uri: string, start: number, end: number) {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function createDefinition(
  name: string,
  uri = stylesUri,
  provenance: StyleProvenance = { kind: 'authored' },
): ClassDefinition {
  const location = createLocation(uri, 0, name.length + 1)

  return {
    name,
    location,
    selectorLocation: location,
    scopes: [{ kind: 'global' }],
    provenance,
  }
}

function createReference(
  name: string,
  kind: NamedClassReference['kind'] = 'static',
  uri = htmlUri,
): NamedClassReference {
  return {
    kind,
    name,
    location: createLocation(uri, 12, 12 + name.length),
  }
}

describe('Class reference relationships', () => {
  it('connects a definition to matching references across documents', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const first = createReference('button')
    const second = createReference('button', 'static', 'file:///about.html')
    const unrelated = createReference('card')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [first, unrelated],
    })

    index.register({
      documentUri: second.location.uri,
      classDefinitions: [],
      classReferences: [second],
    })

    expect(index.findRelationshipsForDefinition(definition)).toEqual([
      {
        definition,
        reference: first,
        evidence: {
          kind: 'source',
          reason: 'Authored class selector and static reference share the same class name',
          locations: [definition.location, first.location],
        },
      },
      {
        definition,
        reference: second,
        evidence: {
          kind: 'source',
          reason: 'Authored class selector and static reference share the same class name',
          locations: [definition.location, second.location],
        },
      },
    ])
  })

  it('connects a reference to matching definitions across documents', () => {
    const index = createClassIndex()

    const first = createDefinition('button')
    const second = createDefinition('button', 'file:///theme.css')
    const reference = createReference('button')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [first, createDefinition('card')],
      classReferences: [],
    })

    index.register({
      documentUri: second.location.uri,
      classDefinitions: [second],
      classReferences: [],
    })

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForReference(reference)).toEqual([
      {
        definition: first,
        reference,
        evidence: {
          kind: 'source',
          reason: 'Authored class selector and static reference share the same class name',
          locations: [first.location, reference.location],
        },
      },
      {
        definition: second,
        reference,
        evidence: {
          kind: 'source',
          reason: 'Authored class selector and static reference share the same class name',
          locations: [second.location, reference.location],
        },
      },
    ])
  })

  it('uses the same evidence in both query directions', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const reference = createReference('button')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForDefinition(definition)).toHaveLength(1)

    expect(index.findRelationshipsForDefinition(definition)).toEqual(
      index.findRelationshipsForReference(reference),
    )
  })

  it('distinguishes possible references from static references', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const reference = createReference('button', 'possible')

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForDefinition(definition)).toEqual([
      {
        definition,
        reference,
        evidence: {
          kind: 'inferred',
          reason: 'Potential class relationship based on a shared class name',
          locations: [definition.location, reference.location],
        },
      },
    ])
  })

  it.each<StyleProvenance>([
    {
      kind: 'generated',
      generator: 'example',
      originalLocations: [createLocation('file:///styles.scss', 0, 7)],
    },
    { kind: 'unknown' },
  ])('uses inferred evidence for non-authored provenance: $kind', (provenance) => {
    const index = createClassIndex()
    const definition = createDefinition('button', stylesUri, provenance)
    const reference = createReference('button')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    expect(index.findRelationshipsForReference(reference)).toEqual([
      {
        definition,
        reference,
        evidence: {
          kind: 'inferred',
          reason: 'Potential class relationship based on a shared class name',
          locations: [definition.location, reference.location],
        },
      },
    ])
  })

  it('does not create named relationships for unresolved references', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')

    const reference: ClassReference = {
      kind: 'unresolved',
      expression: 'button',
      location: createLocation(htmlUri, 12, 18),
    }

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForReference(reference)).toEqual([])
    expect(index.findRelationshipsForDefinition(definition)).toEqual([])
  })

  it('does not create relationships between different class names', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const reference = createReference('Button')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForDefinition(definition)).toEqual([])
    expect(index.findRelationshipsForReference(reference)).toEqual([])
  })

  it('uses current definitions after document replacement', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const replacement = createDefinition('card')
    const reference = createReference('button')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    const previous = index.findRelationshipsForReference(reference)

    index.register({
      documentUri: stylesUri,
      classDefinitions: [replacement],
      classReferences: [],
    })

    expect(previous).toMatchObject([{ definition, reference }])
    expect(index.findRelationshipsForReference(reference)).toEqual([])
    expect(index.findRelationshipsForReference(createReference('card'))).toMatchObject([
      { definition: replacement },
    ])
  })

  it('uses current references after document replacement', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const reference = createReference('button')
    const replacement = createReference('card')

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForDefinition(definition)).toMatchObject([
      { definition, reference },
    ])

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [replacement],
    })

    expect(index.findRelationshipsForDefinition(definition)).toEqual([])
    expect(index.findRelationshipsForDefinition(createDefinition('card'))).toMatchObject([
      { reference: replacement },
    ])
  })

  it('removes relationships when counterpart documents are removed', () => {
    const index = createClassIndex()
    const definition = createDefinition('button')
    const reference = createReference('button')

    index.register({
      documentUri: stylesUri,
      classDefinitions: [definition],
      classReferences: [],
    })

    index.register({
      documentUri: htmlUri,
      classDefinitions: [],
      classReferences: [reference],
    })

    expect(index.findRelationshipsForDefinition(definition)).toHaveLength(1)
    expect(index.findRelationshipsForReference(reference)).toHaveLength(1)

    index.remove(htmlUri)

    expect(index.findRelationshipsForDefinition(definition)).toEqual([])
    expect(index.findRelationshipsForReference(reference)).toHaveLength(1)

    index.remove(stylesUri)

    expect(index.findRelationshipsForReference(reference)).toEqual([])
  })
})
