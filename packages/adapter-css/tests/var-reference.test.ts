import { describe, expect, it } from 'vitest'

import { extractVarReferences } from '../src/var-reference.js'

function summarize(value: string) {
  return extractVarReferences(value).map((reference) => ({
    name: reference.name,
    nameText: value.slice(reference.nameRange.start, reference.nameRange.end),
    functionText: value.slice(reference.functionRange.start, reference.functionRange.end),
    fallback:
      reference.fallbackRange === undefined
        ? undefined
        : value.slice(reference.fallbackRange.start, reference.fallbackRange.end),
  }))
}

describe('extractVarReferences', () => {
  it('extracts a reference with precise offsets', () => {
    expect(extractVarReferences('var(--primary)')).toEqual([
      {
        name: '--primary',
        nameRange: { start: 4, end: 13 },
        functionRange: { start: 0, end: 14 },
      },
    ])
  })

  it('preserves fallback text and offsets', () => {
    expect(extractVarReferences('var(--primary, blue)')).toEqual([
      {
        name: '--primary',
        nameRange: { start: 4, end: 13 },
        functionRange: { start: 0, end: 20 },
        fallbackRange: { start: 14, end: 19 },
      },
    ])
  })

  it('distinguishes empty fallbacks from absent fallbacks', () => {
    expect(extractVarReferences('var(--primary,)')).toEqual([
      {
        name: '--primary',
        nameRange: { start: 4, end: 13 },
        functionRange: { start: 0, end: 15 },
        fallbackRange: { start: 14, end: 14 },
      },
    ])

    expect(extractVarReferences('var(--primary)')[0]?.fallbackRange).toBeUndefined()
  })

  it('preserves whitespace-only fallbacks', () => {
    expect(summarize('var(--color,  )')[0]?.fallback).toBe('  ')
  })

  it('preserves fallbacks containing multiple commas', () => {
    expect(summarize('var(--font, Arial, sans-serif)')).toEqual([
      {
        name: '--font',
        nameText: '--font',
        functionText: 'var(--font, Arial, sans-serif)',
        fallback: ' Arial, sans-serif',
      },
    ])
  })

  it('extracts nested fallback references in source order', () => {
    expect(summarize('var(--primary, var(--secondary, blue))')).toEqual([
      {
        name: '--primary',
        nameText: '--primary',
        functionText: 'var(--primary, var(--secondary, blue))',
        fallback: ' var(--secondary, blue)',
      },
      {
        name: '--secondary',
        nameText: '--secondary',
        functionText: 'var(--secondary, blue)',
        fallback: ' blue',
      },
    ])
  })

  it('extracts references inside other functions', () => {
    expect(
      extractVarReferences('calc(var(--spacing) * var(--scale))').map(
        (reference) => reference.name,
      ),
    ).toEqual(['--spacing', '--scale'])
  })

  it('handles nested blocks in custom property values', () => {
    expect(
      extractVarReferences('{ color: var(--color); padding: [var(--spacing)]; }').map(
        (reference) => reference.name,
      ),
    ).toEqual(['--color', '--spacing'])
  })

  it('preserves nested blocks and functions within fallbacks', () => {
    const fallback = ' { color: rgb(10 20 30); values: [1, (2, 3)]; }'
    const value = `var(--tokens,${fallback})`

    expect(summarize(value)[0]?.fallback).toBe(fallback)
  })

  it('ignores comments and whitespace between arguments', () => {
    expect(summarize('var( --color /* comment */, blue)')).toEqual([
      {
        name: '--color',
        nameText: '--color',
        functionText: 'var( --color /* comment */, blue)',
        fallback: ' blue',
      },
    ])
  })

  it('preserves comments within fallbacks', () => {
    expect(summarize('var(--color, /* fallback */ blue)')[0]?.fallback).toBe(' /* fallback */ blue')
  })

  it('recognizes escaped function and custom property names', () => {
    const value = String.raw`\76 ar(--\63 olor)`

    expect(summarize(value)).toEqual([
      {
        name: '--color',
        nameText: String.raw`--\63 olor`,
        functionText: value,
        fallback: undefined,
      },
    ])
  })

  it('recognizes case-insensitive function names without changing property names', () => {
    expect(
      extractVarReferences('VAR(--Brand) var(--brand)').map((reference) => reference.name),
    ).toEqual(['--Brand', '--brand'])
  })

  it('preserves repeated occurrences', () => {
    expect(extractVarReferences('var(--color) var(--color)')).toEqual([
      {
        name: '--color',
        nameRange: { start: 4, end: 11 },
        functionRange: { start: 0, end: 12 },
      },
      {
        name: '--color',
        nameRange: { start: 17, end: 24 },
        functionRange: { start: 13, end: 25 },
      },
    ])
  })

  it('preserves UTF-16 offsets across Unicode characters and CRLF', () => {
    expect(extractVarReferences('/* 🎨 */\r\nvar(--x, var(--y,))')).toEqual([
      {
        name: '--x',
        nameRange: { start: 14, end: 17 },
        functionRange: { start: 10, end: 29 },
        fallbackRange: { start: 18, end: 28 },
      },
      {
        name: '--y',
        nameRange: { start: 23, end: 26 },
        functionRange: { start: 19, end: 28 },
        fallbackRange: { start: 27, end: 27 },
      },
    ])
  })

  it.each([
    '',
    'red',
    '--color',
    '"var(--ignored)"',
    '/* var(--ignored) */',
    'url("var(--ignored)")',
    'variable(--color)',
    'var()',
    'var(color, red)',
    'var(--, red)',
    'var(--color extra)',
    'var(--color',
    'var(--color, [red)',
  ])('does not extract unsupported or incomplete expressions: %s', (value) => {
    expect(extractVarReferences(value)).toEqual([])
  })
})
