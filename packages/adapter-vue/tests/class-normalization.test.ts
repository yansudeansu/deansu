import { describe, expect, it } from 'vitest'
import {
  normalizeClassArray,
  normalizeClassObjectKeys,
  normalizeClassString,
  normalizedClassEvidence,
} from '../src/class-normalization.js'

describe('normalizeClassString', () => {
  it.each([
    ['', ''],
    [' card ', 'card'],
    ['\u00a0card\u00a0', 'card'],
    ['card\u00a0active', 'card\u00a0active'],
    ['\u2003card\u2003', 'card'],
    ['\u00a0', ''],
    ['card\tactive', 'card\tactive'],
  ])('normalizes %j to %j', (value, expected) => {
    expect(normalizeClassString(value)).toBe(expected)
  })
})

describe('normalizeClassArray', () => {
  it.each([
    { values: [], expected: '' },
    { values: ['card', 'active'], expected: 'card active' },
    { values: ['\u00a0card\u00a0', 'active'], expected: 'card active' },
    { values: ['card\u00a0active', 'label'], expected: 'card\u00a0active label' },
    { values: ['', 'card', '\u00a0', 'active'], expected: 'card active' },
    { values: ['card', 'card'], expected: 'card card' },
  ])('normalizes array entries: $values', ({ values, expected }) => {
    expect(normalizeClassArray(values)).toBe(expected)
  })
})

describe('normalizeClassObjectKeys', () => {
  it.each([
    { keys: [], expected: '' },
    { keys: ['\u00a0card\u00a0'], expected: 'card' },
    { keys: ['card\u00a0active'], expected: 'card\u00a0active' },
    { keys: ['card\u00a0', 'active'], expected: 'card\u00a0 active' },
    { keys: ['card', '\u00a0active'], expected: 'card \u00a0active' },
    { keys: ['card', 'active label'], expected: 'card active label' },
    { keys: ['', 'card', ''], expected: 'card' },
  ])('normalizes object keys: $keys', ({ keys, expected }) => {
    expect(normalizeClassObjectKeys(keys)).toBe(expected)
  })
})

describe('normalizedClassEvidence', () => {
  it.each([
    { value: '', established: [] },
    { value: '\u00a0', established: [] },
    { value: '\u00a0card\u00a0', established: ['card'] },
    { value: 'card\u00a0active', established: ['card\u00a0active'] },
    { value: 'card\u00a0 active', established: ['card\u00a0', 'active'] },
    { value: 'card\tactive', established: ['card', 'active'] },
    { value: 'card card active', established: ['card', 'active'] },
  ])('establishes normalized membership: $value', ({ value, established }) => {
    expect(normalizedClassEvidence(value)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })
})
