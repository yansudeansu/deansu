import type { StyleDeclaration, StyleScope } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  getContextualDeclarationKey,
  getDeclarationOccurrenceKey,
  getDeclarationSourceKey,
} from '../src/style-identity.js'

const declaration: StyleDeclaration = {
  property: 'color',
  value: 'red',
  important: false,
  provenance: { kind: 'authored' },
  location: {
    uri: 'file:///shared.css',
    range: {
      start: { offset: 10, line: 0, column: 10 },
      end: { offset: 20, line: 0, column: 20 },
    },
  },
}

const scopes: readonly StyleScope[] = [{ kind: 'global' }]

describe('declaration occurrence identity', () => {
  it('distinguishes repeated occurrences of the same declaration', () => {
    const first = getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-1')
    const second = getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-2')

    expect(first).not.toBe(second)
    expect(first).toBe(getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-1'))
  })

  it('preserves authored and contextual identities independently', () => {
    const source = getDeclarationSourceKey(declaration)
    const contextual = getContextualDeclarationKey(declaration, scopes)

    getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-1')
    getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-2')

    expect(getDeclarationSourceKey(declaration)).toBe(source)
    expect(getContextualDeclarationKey(declaration, scopes)).toBe(contextual)
  })

  it('distinguishes styling scopes within an occurrence', () => {
    expect(getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-1')).not.toBe(
      getDeclarationOccurrenceKey(declaration, [{ kind: 'unknown' }], 'occurrence-1'),
    )
  })

  it('distinguishes authored declarations within an occurrence', () => {
    expect(getDeclarationOccurrenceKey(declaration, scopes, 'occurrence-1')).not.toBe(
      getDeclarationOccurrenceKey(
        { ...declaration, property: 'background-color' },
        scopes,
        'occurrence-1',
      ),
    )
  })
})
