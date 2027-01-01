import type { StylingAnalysisResult } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { snapshotStylingResult } from '../src/analysis-snapshot.js'
import { getStylingFindingsKey } from '../src/style-identity.js'

const base: StylingAnalysisResult = {
  documentUri: 'file:///styles.css',
  status: 'complete',
  diagnostics: [],
  rules: [],
  classDefinitions: [],
}

describe('Custom property registration evidence', () => {
  it('preserves unavailable registration discovery', () => {
    const snapshot = snapshotStylingResult(base)

    expect(snapshot.customPropertyRegistrations).toBeUndefined()
  })

  it('preserves complete empty registration discovery', () => {
    const snapshot = snapshotStylingResult({
      ...base,
      customPropertyRegistrations: {
        complete: true,
        registrations: [],
      },
    })

    expect(snapshot.customPropertyRegistrations).toEqual({
      complete: true,
      registrations: [],
    })

    expect(Object.isFrozen(snapshot.customPropertyRegistrations)).toBe(true)
    expect(Object.isFrozen(snapshot.customPropertyRegistrations?.registrations)).toBe(true)
  })

  it('distinguishes unavailable, complete and incomplete interpretations', () => {
    const complete: StylingAnalysisResult = {
      ...base,
      customPropertyRegistrations: {
        complete: true,
        registrations: [],
      },
    }

    const incomplete: StylingAnalysisResult = {
      ...base,
      customPropertyRegistrations: {
        complete: false,
        registrations: [],
      },
    }

    const keys = new Set([base, complete, incomplete].map(getStylingFindingsKey))

    expect(keys.size).toBe(3)
  })
})
