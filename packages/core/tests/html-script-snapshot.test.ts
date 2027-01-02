import type { FrameworkAnalysisResult } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { snapshotFrameworkResult } from '../src/analysis-snapshot.js'

const uri = 'file:///project/host.html'

const base = {
  documentUri: uri,
  status: 'complete',
  diagnostics: [],
  classReferences: [],
  styleBlocks: [],
} satisfies FrameworkAnalysisResult

function location(start: number, end: number) {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function reference() {
  return {
    kind: 'module' as const,
    specifier: './entry.ts',
    location: location(0, 48),
    specifierLocation: location(27, 37),
    resolutionLimitation: {
      reason: 'Authored base URL',
      location: location(50, 70),
    },
  }
}

describe('HTML script reference snapshots', () => {
  it('preserves unavailable script discovery', () => {
    expect(snapshotFrameworkResult(base)).not.toHaveProperty('htmlScriptReferences')
  })

  it('preserves and freezes empty script discovery', () => {
    const htmlScriptReferences: ReturnType<typeof reference>[] = []
    const snapshot = snapshotFrameworkResult({ ...base, htmlScriptReferences })

    expect(snapshot.htmlScriptReferences).toEqual([])
    expect(snapshot.htmlScriptReferences).not.toBe(htmlScriptReferences)
    expect(Object.isFrozen(snapshot.htmlScriptReferences)).toBe(true)
  })

  it('preserves repeated references and script kinds', () => {
    const htmlScriptReferences = [
      reference(),
      { ...reference(), kind: 'classic' as const },
      reference(),
    ]

    const snapshot = snapshotFrameworkResult({ ...base, htmlScriptReferences })

    expect(snapshot.htmlScriptReferences).toEqual(htmlScriptReferences)
    expect(snapshot.htmlScriptReferences).toHaveLength(3)
  })

  it('independently freezes references and resolution limitations', () => {
    const original = reference()
    const snapshot = snapshotFrameworkResult({
      ...base,
      htmlScriptReferences: [original],
    })
    const captured = snapshot.htmlScriptReferences?.[0]

    if (!captured?.resolutionLimitation) {
      throw new Error('Expected captured script resolution limitation')
    }

    expect(captured).toEqual(original)
    expect(captured).not.toBe(original)
    expect(captured.resolutionLimitation).not.toBe(original.resolutionLimitation)

    expect(Object.isFrozen(snapshot.htmlScriptReferences)).toBe(true)
    expect(Object.isFrozen(captured)).toBe(true)
    expect(Object.isFrozen(captured.resolutionLimitation)).toBe(true)

    for (const [source, copy] of [
      [original.location, captured.location],
      [original.specifierLocation, captured.specifierLocation],
      [original.resolutionLimitation.location, captured.resolutionLimitation.location],
    ] as const) {
      expect(copy).not.toBe(source)
      expect(copy.range).not.toBe(source.range)
      expect(copy.range.start).not.toBe(source.range.start)
      expect(copy.range.end).not.toBe(source.range.end)

      expect(Object.isFrozen(copy)).toBe(true)
      expect(Object.isFrozen(copy.range)).toBe(true)
      expect(Object.isFrozen(copy.range.start)).toBe(true)
      expect(Object.isFrozen(copy.range.end)).toBe(true)
    }
  })

  it('isolates retained script evidence from subsequent adapter mutations', () => {
    const original = reference()
    const htmlScriptReferences = [original]
    const snapshot = snapshotFrameworkResult({ ...base, htmlScriptReferences })

    original.specifier = './changed.ts'
    original.location.range.start.offset = 99
    original.specifierLocation.range.end.offset = 100
    original.resolutionLimitation.reason = 'Changed limitation'
    original.resolutionLimitation.location.range.end.offset = 101
    htmlScriptReferences.push(reference())

    expect(snapshot.htmlScriptReferences).toEqual([reference()])
  })

  it('preserves references without resolution limitations', () => {
    const { kind, specifier, location, specifierLocation } = reference()
    const original = { kind, specifier, location, specifierLocation }

    const snapshot = snapshotFrameworkResult({
      ...base,
      htmlScriptReferences: [original],
    })

    expect(snapshot.htmlScriptReferences).toEqual([original])
    expect(snapshot.htmlScriptReferences?.[0]).not.toHaveProperty('resolutionLimitation')
  })
})
