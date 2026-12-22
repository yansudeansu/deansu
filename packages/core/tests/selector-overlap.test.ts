import type { SelectorSubject } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { compareSelectorSubjects, type SelectorOverlap } from '../src/selector-overlap.js'

const cases = [
  ['different element types', { typeName: 'button' }, { typeName: 'input' }, 'disjoint'],
  ['matching element types', { typeName: 'button' }, { typeName: 'button' }, 'potential'],
  ['type name capitalization', { typeName: 'BUTTON' }, { typeName: 'button' }, 'potential'],
  ['unrestricted element types', {}, { typeName: 'button' }, 'potential'],
  ['different IDs', { id: 'first' }, { id: 'second' }, 'disjoint'],
  ['matching IDs', { id: 'first' }, { id: 'first' }, 'potential'],
  ['ID capitalization', { id: 'Submit' }, { id: 'submit' }, 'potential'],
  ['unrestricted IDs', { id: 'first' }, {}, 'potential'],
  ['ordinary elements', { pseudoElement: null }, { pseudoElement: null }, 'potential'],
  ['element and pseudo-element', { pseudoElement: null }, { pseudoElement: 'before' }, 'disjoint'],
  [
    'different pseudo-elements',
    { pseudoElement: 'before' },
    { pseudoElement: 'after' },
    'disjoint',
  ],
  [
    'matching pseudo-elements',
    { pseudoElement: 'before' },
    { pseudoElement: 'before' },
    'potential',
  ],
  ['unknown pseudo-element target', {}, { pseudoElement: 'before' }, 'potential'],
  ['unrestricted subjects', {}, {}, 'potential'],
  ['missing first subject', undefined, {}, 'unknown'],
  ['missing second subject', {}, undefined, 'unknown'],
  ['missing subjects', undefined, undefined, 'unknown'],
  [
    'incompatible originating element types',
    { typeName: 'button', pseudoElement: 'before' },
    { typeName: 'input', pseudoElement: 'before' },
    'disjoint',
  ],
] satisfies readonly (readonly [
  string,
  SelectorSubject | undefined,
  SelectorSubject | undefined,
  SelectorOverlap,
])[]

describe('compareSelectorSubjects', () => {
  it.each(cases)('compares %s', (_name, first, second, expected) => {
    expect(compareSelectorSubjects(first, second)).toBe(expected)
    expect(compareSelectorSubjects(second, first)).toBe(expected)
  })
})
