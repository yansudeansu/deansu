import type { ScopeAttributeCandidate, SelectorBoundary } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createSourceLocationResolver } from '../src/source.js'
import { snapshotStyleBoundaryFindings } from '../src/style-boundary-snapshot.js'

const resolve = createSourceLocationResolver({
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: ':deep(.card)',
})

function createBoundary(): SelectorBoundary {
  return {
    kind: 'deep',
    framework: 'vue',
    selectorLocation: resolve(0, 12),
    location: resolve(0, 12),
    owner: resolve(0, 12),
    argumentLocation: resolve(6, 11),
    evidence: {
      kind: 'inferred',
      reason: 'Authored deep selector',
      locations: [resolve(0, 12)],
    },
  }
}

function createScopeAttribute(): ScopeAttributeCandidate {
  return {
    framework: 'vue',
    kind: 'component',
    name: 'data-v-card',
    location: resolve(0, 12),
    selectorLocation: resolve(0, 12),
    evidence: {
      kind: 'inferred',
      reason: 'Potential scope attribute',
      locations: [resolve(0, 12)],
    },
  }
}

describe('Style boundary snapshots', () => {
  it('snapshots empty findings', () => {
    const snapshot = snapshotStyleBoundaryFindings({
      boundaries: [],
      scopeAttributes: [],
    })

    expect(snapshot).toEqual({
      boundaries: [],
      scopeAttributes: [],
    })

    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot.boundaries)).toBe(true)
    expect(Object.isFrozen(snapshot.scopeAttributes)).toBe(true)
  })

  it('preserves boundary findings independently of adapter objects', () => {
    const boundary = createBoundary()
    const boundaries = [boundary]

    const snapshot = snapshotStyleBoundaryFindings({
      boundaries,
      scopeAttributes: [],
    })

    expect(snapshot.boundaries).toEqual(boundaries)
    expect(snapshot.boundaries).not.toBe(boundaries)
    expect(snapshot.boundaries[0]).not.toBe(boundary)

    boundaries.length = 0

    expect(snapshot.boundaries).toHaveLength(1)
    expect(Object.isFrozen(boundary)).toBe(false)
  })

  it('deeply freezes boundary locations and inferred evidence', () => {
    const snapshot = snapshotStyleBoundaryFindings({
      boundaries: [createBoundary()],
      scopeAttributes: [],
    })

    const boundary = snapshot.boundaries[0]
    if (!boundary?.argumentLocation) {
      throw new Error('Expected a boundary with an argument location')
    }

    expect(Object.isFrozen(boundary)).toBe(true)
    expect(Object.isFrozen(boundary.evidence)).toBe(true)
    expect(Object.isFrozen(boundary.evidence.locations)).toBe(true)

    for (const location of [
      boundary.location,
      boundary.selectorLocation,
      boundary.owner,
      boundary.argumentLocation,
      ...boundary.evidence.locations,
    ]) {
      expect(Object.isFrozen(location)).toBe(true)
      expect(Object.isFrozen(location.range)).toBe(true)
      expect(Object.isFrozen(location.range.start)).toBe(true)
      expect(Object.isFrozen(location.range.end)).toBe(true)
    }
  })

  it('preserves boundaries without selector arguments', () => {
    const boundary = { ...createBoundary() }
    delete boundary.argumentLocation

    const snapshot = snapshotStyleBoundaryFindings({
      boundaries: [{ ...boundary, kind: 'host' }],
      scopeAttributes: [],
    })

    expect(snapshot.boundaries[0]?.kind).toBe('host')
    expect(snapshot.boundaries[0]).not.toHaveProperty('argumentLocation')
  })

  it('preserves scope attribute candidates independently of adapter objects', () => {
    const attribute = createScopeAttribute()
    const scopeAttributes = [attribute]

    const snapshot = snapshotStyleBoundaryFindings({
      boundaries: [],
      scopeAttributes,
    })

    expect(snapshot.scopeAttributes).toEqual(scopeAttributes)
    expect(snapshot.scopeAttributes).not.toBe(scopeAttributes)
    expect(snapshot.scopeAttributes[0]).not.toBe(attribute)

    scopeAttributes.length = 0

    expect(snapshot.scopeAttributes).toHaveLength(1)
    expect(Object.isFrozen(attribute)).toBe(false)
  })

  it('deeply freezes scope attribute locations and evidence', () => {
    const snapshot = snapshotStyleBoundaryFindings({
      boundaries: [],
      scopeAttributes: [createScopeAttribute()],
    })

    const attribute = snapshot.scopeAttributes[0]
    if (!attribute) {
      throw new Error('Expected a scope attribute candidate')
    }

    expect(Object.isFrozen(attribute)).toBe(true)
    expect(Object.isFrozen(attribute.evidence)).toBe(true)
    expect(Object.isFrozen(attribute.evidence.locations)).toBe(true)

    for (const location of [
      attribute.location,
      attribute.selectorLocation,
      ...attribute.evidence.locations,
    ]) {
      expect(Object.isFrozen(location)).toBe(true)
      expect(Object.isFrozen(location.range)).toBe(true)
      expect(Object.isFrozen(location.range.start)).toBe(true)
      expect(Object.isFrozen(location.range.end)).toBe(true)
    }
  })
})
