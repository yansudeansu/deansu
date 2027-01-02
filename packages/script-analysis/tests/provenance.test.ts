import { describe, expect, it } from 'vitest'
import { attributeFrameworkFindings } from '../src/provenance.js'

describe('framework finding provenance', () => {
  it('attributes findings without mutating interpreter results', () => {
    const original = Object.freeze({ name: 'card' })
    const findings = Object.freeze([original])

    const result = attributeFrameworkFindings('react', findings)

    expect(result).toEqual([{ name: 'card', frameworkId: 'react' }])
    expect(original).toEqual({ name: 'card' })
    expect(result[0]).not.toBe(original)
  })

  it('preserves independent interpretations of identical findings', () => {
    const findings = [{ name: 'card' }]

    const react = attributeFrameworkFindings('react', findings)
    const angular = attributeFrameworkFindings('angular', findings)

    expect([...react, ...angular]).toEqual([
      { name: 'card', frameworkId: 'react' },
      { name: 'card', frameworkId: 'angular' },
    ])
  })

  it('preserves distinct authored occurrences and their order', () => {
    const findings = [
      { name: 'card', offset: 10 },
      { name: 'card', offset: 20 },
      { name: 'card', offset: 10 },
    ]

    expect(attributeFrameworkFindings('react', findings)).toEqual([
      { name: 'card', offset: 10, frameworkId: 'react' },
      { name: 'card', offset: 20, frameworkId: 'react' },
      { name: 'card', offset: 10, frameworkId: 'react' },
    ])
  })

  it('preserves unavailable findings separately from empty findings', () => {
    expect(attributeFrameworkFindings('react', undefined)).toBeUndefined()
    expect(attributeFrameworkFindings('react', [])).toEqual([])
  })
})
