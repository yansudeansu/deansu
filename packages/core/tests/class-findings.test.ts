import type {
  ClassDefinition,
  ClassReference,
  StyleProvenance,
  StyleScope,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { createClassFindingsSnapshot } from '../src/class-findings.js'

function createLocation(uri = 'file:///styles.css') {
  return {
    uri,
    range: {
      start: { line: 0, column: 0, offset: 0 },
      end: { line: 0, column: 7, offset: 7 },
    },
  }
}

describe('createClassFindingsSnapshot', () => {
  it('creates an immutable empty snapshot', () => {
    const snapshot = createClassFindingsSnapshot({
      documentUri: 'file:///styles.css',
      classDefinitions: [],
      classReferences: [],
    })

    expect(snapshot).toEqual({
      documentUri: 'file:///styles.css',
      classDefinitions: [],
      classReferences: [],
    })

    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot.classDefinitions)).toBe(true)
    expect(Object.isFrozen(snapshot.classReferences)).toBe(true)
  })

  it('preserves all styling scope and provenance variants', () => {
    const location = createLocation()

    const scopes: readonly StyleScope[] = [
      { kind: 'global' },
      { kind: 'component', owner: location },
      { kind: 'css-module', moduleUri: 'file:///styles.module.css' },
      { kind: 'css-scope', text: '@scope (.card)', location },
      { kind: 'shadow-root', owner: location },
      { kind: 'shadow-root' },
      { kind: 'unknown' },
    ]

    const provenances: readonly StyleProvenance[] = [
      { kind: 'authored' },
      {
        kind: 'generated',
        generator: 'example',
        originalLocations: [location],
      },
      { kind: 'unknown' },
    ]

    const definitions: readonly ClassDefinition[] = provenances.map((provenance) => ({
      name: 'button',
      location,
      selectorLocation: location,
      scopes,
      provenance,
    }))

    const snapshot = createClassFindingsSnapshot({
      documentUri: location.uri,
      classDefinitions: definitions,
      classReferences: [],
    })

    expect(snapshot.classDefinitions).toEqual(definitions)
    expect(snapshot.classDefinitions).not.toBe(definitions)

    expect(
      snapshot.classDefinitions.every(
        (definition) =>
          Object.isFrozen(definition) &&
          Object.isFrozen(definition.location) &&
          Object.isFrozen(definition.location.range) &&
          Object.isFrozen(definition.location.range.start) &&
          Object.isFrozen(definition.location.range.end) &&
          Object.isFrozen(definition.selectorLocation) &&
          Object.isFrozen(definition.scopes) &&
          definition.scopes.every(Object.isFrozen) &&
          Object.isFrozen(definition.provenance),
      ),
    ).toBe(true)
  })

  it('preserves static, possible and unresolved references', () => {
    const location = createLocation('file:///index.html')

    const references: readonly ClassReference[] = [
      { kind: 'static', name: 'button', location },
      { kind: 'possible', name: 'active', location, component: location },
      { kind: 'unresolved', expression: 'className', location },
    ]

    const snapshot = createClassFindingsSnapshot({
      documentUri: location.uri,
      classDefinitions: [],
      classReferences: references,
    })

    expect(snapshot.classReferences).toEqual(references)
    expect(snapshot.classReferences).not.toBe(references)
    expect(snapshot.classReferences.every(Object.isFrozen)).toBe(true)
  })

  it('isolates indexed findings from external mutations', () => {
    const location = createLocation()
    const originalLocation = createLocation('file:///styles.scss')
    const owner = createLocation('file:///component.vue')
    const component = createLocation('file:///component.vue')

    const definition = {
      name: 'button',
      location,
      selectorLocation: location,
      scopes: [{ kind: 'component' as const, owner }],
      provenance: {
        kind: 'generated' as const,
        originalLocations: [originalLocation],
      },
    }

    const reference = {
      kind: 'static' as const,
      name: 'button',
      location,
      component,
    }

    const findings = {
      documentUri: location.uri,
      classDefinitions: [definition],
      classReferences: [reference],
    }

    const snapshot = createClassFindingsSnapshot(findings)

    findings.documentUri = 'file:///modified.css'
    definition.name = 'modified'
    reference.name = 'modified'
    location.range.start.offset = 5
    originalLocation.range.end.offset = 10
    owner.uri = 'file:///modified.vue'
    component.uri = 'file:///modified.vue'

    findings.classDefinitions.length = 0
    findings.classReferences.length = 0

    expect(snapshot.documentUri).toBe('file:///styles.css')

    expect(snapshot.classDefinitions).toEqual([
      {
        name: 'button',
        location: createLocation(),
        selectorLocation: createLocation(),
        scopes: [
          {
            kind: 'component',
            owner: createLocation('file:///component.vue'),
          },
        ],
        provenance: {
          kind: 'generated',
          originalLocations: [createLocation('file:///styles.scss')],
        },
      },
    ])

    expect(snapshot.classReferences).toEqual([
      {
        kind: 'static',
        name: 'button',
        location: createLocation(),
        component: createLocation('file:///component.vue'),
      },
    ])
  })
})
