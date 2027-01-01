import type { FrameworkAnalysisResult } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { snapshotFrameworkResult } from '../src/analysis-snapshot.js'

const uri = 'file:///project/Storefront.html'

const base = {
  documentUri: uri,
  status: 'complete',
  diagnostics: [],
  classReferences: [],
  styleBlocks: [],
} satisfies FrameworkAnalysisResult

function createLocation() {
  return {
    uri,
    range: {
      start: { line: 0, column: 0, offset: 0 },
      end: { line: 0, column: 6, offset: 6 },
    },
  }
}

function createEntry() {
  return {
    kind: 'document' as const,
    location: createLocation(),
    evidence: {
      kind: 'source' as const,
      reason: 'Authored document element',
      locations: [createLocation()],
    },
  }
}

describe('Framework application entry snapshots', () => {
  it('preserves unavailable entry discovery', () => {
    const snapshot = snapshotFrameworkResult(base)

    expect(snapshot).not.toHaveProperty('applicationEntries')
  })

  it('preserves and freezes empty entry discovery', () => {
    const applicationEntries: ReturnType<typeof createEntry>[] = []
    const snapshot = snapshotFrameworkResult({ ...base, applicationEntries })

    expect(snapshot.applicationEntries).toEqual([])
    expect(snapshot.applicationEntries).not.toBe(applicationEntries)
    expect(Object.isFrozen(snapshot.applicationEntries)).toBe(true)
  })

  it('preserves distinct authored entry occurrences', () => {
    const applicationEntries = [
      createEntry(),
      createEntry(),
      { ...createEntry(), kind: 'bootstrap' as const },
    ]

    const snapshot = snapshotFrameworkResult({ ...base, applicationEntries })

    expect(snapshot.applicationEntries).toEqual(applicationEntries)
    expect(snapshot.applicationEntries).not.toBe(applicationEntries)
    expect(snapshot.applicationEntries).toHaveLength(3)
  })

  it('independently freezes entries and nested source evidence', () => {
    const entry = createEntry()
    const snapshot = snapshotFrameworkResult({
      ...base,
      applicationEntries: [entry],
    })
    const captured = snapshot.applicationEntries?.[0]

    if (!captured) {
      throw new Error('Expected captured application entry')
    }

    expect(captured).toEqual(entry)
    expect(captured).not.toBe(entry)
    expect(Object.isFrozen(snapshot.applicationEntries)).toBe(true)
    expect(Object.isFrozen(captured)).toBe(true)
    expect(captured.evidence).not.toBe(entry.evidence)
    expect(Object.isFrozen(captured.evidence)).toBe(true)
    expect(captured.evidence.locations).not.toBe(entry.evidence.locations)
    expect(Object.isFrozen(captured.evidence.locations)).toBe(true)

    const originalEvidenceLocation = entry.evidence.locations[0]
    const capturedEvidenceLocation = captured.evidence.locations[0]

    if (!originalEvidenceLocation || !capturedEvidenceLocation) {
      throw new Error('Expected original and captured evidence locations')
    }

    const locations = [
      [entry.location, captured.location],
      [originalEvidenceLocation, capturedEvidenceLocation],
    ] as const

    for (const [original, copied] of locations) {
      expect(copied).not.toBe(original)
      expect(copied.range).not.toBe(original.range)
      expect(copied.range.start).not.toBe(original.range.start)
      expect(copied.range.end).not.toBe(original.range.end)

      expect(Object.isFrozen(copied)).toBe(true)
      expect(Object.isFrozen(copied.range)).toBe(true)
      expect(Object.isFrozen(copied.range.start)).toBe(true)
      expect(Object.isFrozen(copied.range.end)).toBe(true)
    }
  })

  it('isolates retained entries from subsequent adapter mutations', () => {
    const entry = createEntry()
    const applicationEntries = [entry]
    const snapshot = snapshotFrameworkResult({ ...base, applicationEntries })

    entry.location.range.start.offset = 99
    entry.evidence.reason = 'Changed evidence'

    const evidenceLocation = entry.evidence.locations[0]

    if (!evidenceLocation) {
      throw new Error('Expected original evidence location')
    }

    evidenceLocation.range.end.offset = 100
    entry.evidence.locations.push(createLocation())
    applicationEntries.push(createEntry())

    expect(snapshot.applicationEntries).toEqual([createEntry()])
    expect(applicationEntries).toHaveLength(2)
  })
})
