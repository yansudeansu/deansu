import type { MarkupElement, MarkupStructuralEvidence } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  evaluateMarkupAncestorPath,
  evaluateMarkupParent,
  evaluateMarkupSiblingSequence,
} from '../src/markup-relationships.js'

const established: MarkupStructuralEvidence = {
  presence: 'established',
  multiplicity: 'single',
  parent: 'established',
  children: 'established',
}

function element(
  overrides: Partial<Extract<MarkupElement, { origin: 'implicit' }>> = {},
): MarkupElement {
  return {
    origin: 'implicit',
    identity: 'native',
    structure: 'document',
    tagName: 'div',
    attributes: [],
    children: [],
    structuralEvidence: established,
    ...overrides,
  }
}

describe('evaluateMarkupParent', () => {
  it('establishes a supported direct parent relationship', () => {
    const child = element()
    const parent = element({ children: [child] })

    expect(evaluateMarkupParent(parent, child)).toBe('established')
  })

  it('does not infer relationships between unrelated elements', () => {
    expect(evaluateMarkupParent(element(), element())).toBe('uncertain')
  })

  it('rejects duplicate authored child references', () => {
    const child = element()
    const parent = element({ children: [child, child] })

    expect(evaluateMarkupParent(parent, child)).toBe('uncertain')
  })

  it.each(['component', 'special', 'unknown'] as const)(
    'preserves uncertainty across a %s parent',
    (identity) => {
      const child = element()
      const parent = element({ identity, children: [child] })

      expect(evaluateMarkupParent(parent, child)).toBe('uncertain')
    },
  )

  it.each(['conditional', 'inert', 'unknown'] as const)(
    'preserves uncertainty for %s presence',
    (presence) => {
      const child = element({
        structuralEvidence: { ...established, presence },
      })

      const parent = element({ children: [child] })

      expect(evaluateMarkupParent(parent, child)).toBe('uncertain')
    },
  )

  it('requires explicit parent evidence', () => {
    const child = element({
      structuralEvidence: {
        ...established,
        parent: 'unknown',
      },
    })

    expect(evaluateMarkupParent(element({ children: [child] }), child)).toBe('uncertain')
  })

  it('does not treat template content as ordinary children', () => {
    const child = element()
    const parent = element({ templateContent: [child] })

    expect(evaluateMarkupParent(parent, child)).toBe('uncertain')
  })
})

describe('evaluateMarkupAncestorPath', () => {
  it('establishes a connected ancestor path', () => {
    const child = element()
    const parent = element({ children: [child] })
    const root = element({ children: [parent] })

    expect(evaluateMarkupAncestorPath([root, parent, child])).toBe('established')
  })

  it('preserves uncertainty across a component boundary', () => {
    const child = element()
    const parent = element({
      identity: 'component',
      children: [child],
    })

    const root = element({ children: [parent] })

    expect(evaluateMarkupAncestorPath([root, parent, child])).toBe('uncertain')
  })

  it('rejects disconnected paths', () => {
    expect(evaluateMarkupAncestorPath([element(), element()])).toBe('uncertain')
  })

  it('does not establish an external parent for a root', () => {
    expect(evaluateMarkupAncestorPath([element()])).toBe('uncertain')
  })

  it('rejects repeated elements in a path', () => {
    const target = element()

    expect(evaluateMarkupAncestorPath([target, target])).toBe('uncertain')
  })

  it('preserves uncertainty for an empty path', () => {
    expect(evaluateMarkupAncestorPath([])).toBe('uncertain')
  })
})

describe('evaluateMarkupSiblingSequence', () => {
  it('establishes a complete native child sequence', () => {
    const parent = element({
      children: [element(), element()],
    })

    expect(evaluateMarkupSiblingSequence(parent)).toBe('established')
  })

  it('establishes an empty supported child sequence', () => {
    expect(evaluateMarkupSiblingSequence(element())).toBe('established')
  })

  it.each(['repeated', 'unknown'] as const)(
    'preserves uncertainty for %s multiplicity',
    (multiplicity) => {
      const child = element({
        structuralEvidence: { ...established, multiplicity },
      })

      expect(evaluateMarkupSiblingSequence(element({ children: [child] }))).toBe('uncertain')
    },
  )

  it('preserves uncertainty for incomplete child sequences', () => {
    const parent = element({
      structuralEvidence: {
        ...established,
        children: 'unknown',
      },
    })

    expect(evaluateMarkupSiblingSequence(parent)).toBe('uncertain')
  })

  it('rejects duplicate child references', () => {
    const child = element()
    const parent = element({ children: [child, child] })

    expect(evaluateMarkupSiblingSequence(parent)).toBe('uncertain')
  })

  it('preserves uncertainty when a child is conditional', () => {
    const child = element({
      structuralEvidence: {
        ...established,
        presence: 'conditional',
      },
    })

    expect(evaluateMarkupSiblingSequence(element({ children: [child] }))).toBe('uncertain')
  })
})
