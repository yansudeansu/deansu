import type { MarkupAttributesEvidence, SelectorAttributeTest } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchAttributeEvidence } from '../src/attribute-evidence-match.js'

const comparison: SelectorAttributeTest = {
  kind: 'attribute',
  name: 'data-state',
  operator: '=',
  value: 'open',
  caseSensitivity: 'sensitive',
}

const presence: SelectorAttributeTest = {
  kind: 'attribute',
  name: 'data-state',
  operator: null,
}

function evidence(
  values: readonly string[],
  mayBeAbsent = false,
  complete = true,
): MarkupAttributesEvidence {
  return {
    complete: true,
    attributes: [
      {
        name: 'data-state',
        values,
        mayBeAbsent,
        complete,
      },
    ],
  }
}

describe('DOM attribute evidence matching', () => {
  it('establishes a known matching value', () => {
    expect(matchAttributeEvidence(comparison, evidence(['open']), true)).toBe('match')
  })

  it('excludes a known different value', () => {
    expect(matchAttributeEvidence(comparison, evidence(['closed']), true)).toBe('no-match')
  })

  it('preserves alternative values as conditional', () => {
    expect(matchAttributeEvidence(comparison, evidence(['open', 'closed']), true)).toBe(
      'conditional',
    )
  })

  it('preserves possible absence as conditional', () => {
    expect(matchAttributeEvidence(comparison, evidence(['open'], true), true)).toBe('conditional')
  })

  it('preserves incomplete values as uncertain', () => {
    expect(matchAttributeEvidence(comparison, evidence(['open'], false, false), true)).toBe(
      'uncertain',
    )
  })

  it('establishes presence independently of value completeness', () => {
    expect(matchAttributeEvidence(presence, evidence([], false, false), true)).toBe('match')
  })

  it('distinguishes empty values from absent attributes', () => {
    expect(matchAttributeEvidence(presence, evidence(['']), true)).toBe('match')
    expect(matchAttributeEvidence(presence, evidence([], true), true)).toBe('no-match')
  })

  it('preserves unknown presence', () => {
    expect(matchAttributeEvidence(presence, evidence([], true, false), true)).toBe('uncertain')
  })

  it('excludes missing names from complete evidence', () => {
    expect(matchAttributeEvidence(comparison, { attributes: [], complete: true }, true)).toBe(
      'no-match',
    )
  })

  it('preserves missing names in incomplete evidence as uncertain', () => {
    expect(matchAttributeEvidence(comparison, { attributes: [], complete: false }, true)).toBe(
      'uncertain',
    )
  })

  it('matches HTML attribute names case-insensitively', () => {
    expect(
      matchAttributeEvidence({ ...comparison, name: 'DATA-STATE' }, evidence(['open']), true),
    ).toBe('match')
  })

  it('preserves case-sensitive foreign attribute names', () => {
    expect(
      matchAttributeEvidence({ ...comparison, name: 'DATA-STATE' }, evidence(['open']), false),
    ).toBe('no-match')
  })

  it('supports explicit ASCII-insensitive value comparison', () => {
    expect(
      matchAttributeEvidence(
        { ...comparison, caseSensitivity: 'ascii-insensitive' },
        evidence(['OPEN']),
        true,
      ),
    ).toBe('match')
  })

  it('preserves ambiguous duplicate evidence as uncertain', () => {
    const original = evidence(['open'])

    expect(
      matchAttributeEvidence(
        comparison,
        {
          ...original,
          attributes: [...original.attributes, ...original.attributes],
        },
        true,
      ),
    ).toBe('uncertain')
  })
})
