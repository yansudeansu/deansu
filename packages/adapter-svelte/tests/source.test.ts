import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createSvelteSource } from '../src/source.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }
}

describe('createSvelteSource', () => {
  it('preserves ordinary source offsets', () => {
    const source = createSvelteSource(createDocument('<div />'))

    expect(source.content).toBe('<div />')
    expect(source.read(1, 4)).toBe('div')
    expect(source.location(1, 4)).toEqual({
      uri: 'file:///Example.svelte',
      range: {
        start: { line: 0, column: 1, offset: 1 },
        end: { line: 0, column: 4, offset: 4 },
      },
    })
  })

  it('maps parser offsets to authored source containing a BOM', () => {
    const source = createSvelteSource(createDocument('\uFEFF<div />'))

    expect(source.content).toBe('<div />')
    expect(source.read(1, 4)).toBe('div')
    expect(source.location(1, 4)).toEqual({
      uri: 'file:///Example.svelte',
      range: {
        start: { line: 0, column: 2, offset: 2 },
        end: { line: 0, column: 5, offset: 5 },
      },
    })
  })

  it('preserves UTF-16 offsets and CRLF line endings', () => {
    const source = createSvelteSource(createDocument('\uFEFF😀\r\n<div />'))

    expect(source.read(0, 2)).toBe('😀')
    expect(source.read(4, 9)).toBe('<div ')
    expect(source.location(4, 9)).toEqual({
      uri: 'file:///Example.svelte',
      range: {
        start: { line: 1, column: 0, offset: 5 },
        end: { line: 1, column: 5, offset: 10 },
      },
    })
  })
})
