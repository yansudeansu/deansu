import type { StyleDeclaration } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import {
  getAffectedProperties,
  getComparablePropertyName,
  getOverlappingProperties,
} from '../src/property-overlap.js'
import { createDeclaration } from './fixtures/custom-property.js'

function declaration(property: string, normalizedProperty?: string): StyleDeclaration {
  return {
    ...createDeclaration('file:///styles.css', property, 'initial'),
    ...(normalizedProperty !== undefined ? { normalizedProperty } : {}),
  }
}

describe('getComparablePropertyName', () => {
  it('normalizes ordinary property names', () => {
    expect(getComparablePropertyName(declaration('COLOR'))).toBe('color')
  })

  it('uses adapter-provided normalized property names', () => {
    expect(getComparablePropertyName(declaration(String.raw`c\6f lor`, 'color'))).toBe('color')
  })

  it('preserves custom property name case', () => {
    expect(getComparablePropertyName(declaration('--Brand'))).toBe('--Brand')
  })

  it('preserves decoded custom property names', () => {
    expect(getComparablePropertyName(declaration(String.raw`--\42 rand`, '--Brand'))).toBe(
      '--Brand',
    )
  })

  it('does not interpret escaped names without normalized metadata', () => {
    expect(getComparablePropertyName(declaration(String.raw`c\6f lor`))).toBeUndefined()
  })

  it('does not compare empty property names', () => {
    expect(getComparablePropertyName(declaration(''))).toBeUndefined()
    expect(getAffectedProperties(declaration(''))).toEqual([])
  })
})

describe('getOverlappingProperties', () => {
  it.each([
    ['color', 'color', ['color']],
    ['COLOR', 'color', ['color']],
    ['color', 'background-color', []],
    ['margin', 'margin-left', ['margin-left']],
    ['padding', 'padding-top', ['padding-top']],
    ['inset', 'top', ['top']],
    ['margin-block', 'margin-block-start', ['margin-block-start']],
    ['margin-inline', 'margin-inline-end', ['margin-inline-end']],
    ['padding-block', 'padding-block-end', ['padding-block-end']],
    ['padding-inline', 'padding-inline-start', ['padding-inline-start']],
    ['inset-block', 'inset-block-start', ['inset-block-start']],
    ['inset-inline', 'inset-inline-end', ['inset-inline-end']],
    ['margin-left', 'margin-right', []],
    ['margin-inline-start', 'margin-left', []],
    ['border', 'border-top-color', ['border-top-color']],
    ['border-top', 'border-color', ['border-top-color']],
    ['border-top', 'border-right', []],
    [
      'border-width',
      'border',
      ['border-bottom-width', 'border-left-width', 'border-right-width', 'border-top-width'],
    ],
    ['border-image', 'border-image-source', ['border-image-source']],
    ['border', 'border-image-source', ['border-image-source']],
    ['border', 'border-radius', []],
    ['border-radius', 'border-top-left-radius', ['border-top-left-radius']],
    ['outline', 'outline-color', ['outline-color']],
    ['background', 'background-color', ['background-color']],
    ['font', 'font-size', ['font-size']],
    ['font', 'line-height', ['line-height']],
    ['flex', 'flex-grow', ['flex-grow']],
    ['flex-flow', 'flex-wrap', ['flex-wrap']],
    ['gap', 'row-gap', ['row-gap']],
    ['overflow', 'overflow-y', ['overflow-y']],
    ['place-content', 'align-content', ['align-content']],
    ['place-items', 'justify-items', ['justify-items']],
    ['place-self', 'align-self', ['align-self']],
    ['grid-area', 'grid-column', ['grid-column-end', 'grid-column-start']],
    ['grid-area', 'grid-row', ['grid-row-end', 'grid-row-start']],
    ['list-style', 'list-style-type', ['list-style-type']],
    ['text-decoration', 'text-decoration-color', ['text-decoration-color']],
    ['--brand', '--brand', ['--brand']],
    ['--Brand', '--brand', []],
    ['--color', 'color', []],
    ['all', 'color', []],
  ] satisfies readonly (readonly [string, string, readonly string[]])[])(
    'compares %s with %s',
    (first, second, expected) => {
      expect(getOverlappingProperties(declaration(first), declaration(second))).toEqual(expected)

      expect(getOverlappingProperties(declaration(second), declaration(first))).toEqual(expected)
    },
  )

  it('compares escaped property names through normalized metadata', () => {
    expect(
      getOverlappingProperties(declaration(String.raw`c\6f lor`, 'color'), declaration('COLOR')),
    ).toEqual(['color'])
  })

  it('does not infer conflicts from unavailable normalized property names', () => {
    expect(
      getOverlappingProperties(declaration(String.raw`c\6f lor`), declaration('color')),
    ).toEqual([])
  })
})
