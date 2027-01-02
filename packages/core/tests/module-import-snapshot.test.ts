import type { FrameworkAnalysisResult } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { snapshotFrameworkResult } from '../src/analysis-snapshot.js'

const uri = 'file:///project/App.tsx'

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

function createReference() {
  const statement = "import Badge from './Badge'"
  const specifier = './Badge'
  const start = statement.indexOf(specifier)

  return {
    dependencyKind: 'binding' as const,
    specifier,
    location: location(0, statement.length),
    specifierLocation: location(start, start + specifier.length),
  }
}

describe('Framework module import snapshots', () => {
  it('preserves unavailable unresolved dynamic import discovery', () => {
    const snapshot = snapshotFrameworkResult(base)

    expect(snapshot).not.toHaveProperty('unresolvedDynamicImports')
  })

  it('preserves immutable empty unresolved dynamic import discovery', () => {
    const unresolvedDynamicImports: NonNullable<
      FrameworkAnalysisResult['unresolvedDynamicImports']
    > = []
    const snapshot = snapshotFrameworkResult({
      ...base,
      unresolvedDynamicImports,
    })

    expect(snapshot.unresolvedDynamicImports).toEqual([])
    expect(snapshot.unresolvedDynamicImports).not.toBe(unresolvedDynamicImports)
    expect(Object.isFrozen(snapshot.unresolvedDynamicImports)).toBe(true)
  })

  it('preserves unresolved dynamic requests without inventing specifiers', () => {
    const statement = 'import(path)'
    const reference = {
      location: location(0, statement.length),
      argumentLocation: location(7, 11),
    }

    const unresolvedDynamicImports = [reference]
    const snapshot = snapshotFrameworkResult({
      ...base,
      moduleImports: [],
      unresolvedDynamicImports,
    })

    const captured = snapshot.unresolvedDynamicImports?.[0]

    expect(captured).toEqual(reference)
    expect(captured).not.toBe(reference)
    expect(captured).not.toHaveProperty('specifier')
    expect(snapshot.moduleImports).toEqual([])

    expect(Object.isFrozen(snapshot.unresolvedDynamicImports)).toBe(true)
    expect(Object.isFrozen(captured)).toBe(true)

    for (const key of ['location', 'argumentLocation'] as const) {
      expect(captured?.[key]).not.toBe(reference[key])
      expect(Object.isFrozen(captured?.[key])).toBe(true)
      expect(Object.isFrozen(captured?.[key].range)).toBe(true)
      expect(Object.isFrozen(captured?.[key].range.start)).toBe(true)
      expect(Object.isFrozen(captured?.[key].range.end)).toBe(true)
    }

    reference.location.range.start.offset = 99
    reference.argumentLocation.range.end.offset = 100
    unresolvedDynamicImports.push(reference)

    expect(snapshot.unresolvedDynamicImports).toHaveLength(1)
    expect(captured?.location).toEqual(location(0, statement.length))
    expect(captured?.argumentLocation).toEqual(location(7, 11))
  })

  it('preserves immutable compilation-dependent stylesheet evidence', () => {
    const statement = "import { type Flags } from './other.css'"
    const specifier = './other.css'
    const start = statement.indexOf(specifier)

    const reference = {
      dependencyKind: 'type-specifier-dependent' as const,
      resolutionMode: 'module' as const,
      languageId: 'css' as const,
      specifier,
      location: location(0, statement.length),
      specifierLocation: location(start, start + specifier.length),
      scopes: [{ kind: 'global' as const }],
    }

    const snapshot = snapshotFrameworkResult({
      ...base,
      externalStyleReferences: [reference],
    })

    const captured = snapshot.externalStyleReferences?.[0]

    expect(captured).toEqual(reference)
    expect(captured).not.toBe(reference)
    expect(Object.isFrozen(snapshot.externalStyleReferences)).toBe(true)
    expect(Object.isFrozen(captured)).toBe(true)

    reference.location.range.start.offset = 99
    reference.specifierLocation.range.end.offset = 100

    expect(captured?.location).toEqual(location(0, statement.length))
    expect(captured?.specifierLocation).toEqual(location(start, start + specifier.length))
    expect(captured?.dependencyKind).toBe('type-specifier-dependent')
  })

  it('preserves unavailable module discovery', () => {
    const snapshot = snapshotFrameworkResult(base)

    expect(snapshot).not.toHaveProperty('moduleImports')
  })

  it('preserves and freezes empty module discovery', () => {
    const moduleImports: ReturnType<typeof createReference>[] = []
    const snapshot = snapshotFrameworkResult({ ...base, moduleImports })

    expect(snapshot.moduleImports).toEqual([])
    expect(snapshot.moduleImports).not.toBe(moduleImports)
    expect(Object.isFrozen(snapshot.moduleImports)).toBe(true)
  })

  it('preserves authored dependency kinds and repeated occurrences', () => {
    const moduleImports = [
      createReference(),
      { ...createReference(), dependencyKind: 'side-effect' as const },
      { ...createReference(), dependencyKind: 're-export' as const },
      {
        ...createReference(),
        dependencyKind: 'type-specifier-dependent' as const,
      },
      createReference(),
    ]

    const snapshot = snapshotFrameworkResult({ ...base, moduleImports })

    expect(snapshot.moduleImports).toEqual(moduleImports)
    expect(snapshot.moduleImports).not.toBe(moduleImports)
    expect(snapshot.moduleImports).toHaveLength(5)
  })

  it('preserves references without dependency classification', () => {
    const { specifier, location, specifierLocation } = createReference()
    const reference = { specifier, location, specifierLocation }

    const snapshot = snapshotFrameworkResult({
      ...base,
      moduleImports: [reference],
    })

    expect(snapshot.moduleImports).toEqual([reference])
    expect(snapshot.moduleImports?.[0]).not.toHaveProperty('dependencyKind')
  })

  it('independently freezes references and their original source ranges', () => {
    const reference = createReference()
    const moduleImports = [reference]
    const snapshot = snapshotFrameworkResult({ ...base, moduleImports })
    const captured = snapshot.moduleImports?.[0]

    if (!captured) {
      throw new Error('Expected captured module import')
    }

    expect(captured).toEqual(reference)
    expect(captured).not.toBe(reference)
    expect(Object.isFrozen(snapshot.moduleImports)).toBe(true)
    expect(Object.isFrozen(captured)).toBe(true)

    for (const key of ['location', 'specifierLocation'] as const) {
      const original = reference[key]
      const copied = captured[key]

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

  it('isolates retained evidence from subsequent adapter mutations', () => {
    const reference = createReference()
    const moduleImports = [reference]
    const snapshot = snapshotFrameworkResult({ ...base, moduleImports })

    reference.specifier = './Changed'
    reference.location.range.start.offset = 99
    reference.specifierLocation.range.end.offset = 100
    moduleImports.push(createReference())

    expect(snapshot.moduleImports).toEqual([createReference()])
    expect(moduleImports).toHaveLength(2)
  })
})
