import type { StyleDeclaration } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import {
  getAffectedProperties,
  hasCompleteAffectedPropertyCoverage,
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
    ['border-block', 'border-block-start-color', ['border-block-start-color']],
    ['border-inline', 'border-inline-end-width', ['border-inline-end-width']],
    ['border-inline-color', 'border-inline-start-color', ['border-inline-start-color']],
    ['border-block-start', 'border-block-start-style', ['border-block-start-style']],
    ['border', 'border-inline-start-color', []],
    ['font', 'font-kerning', ['font-kerning']],
    ['font', 'font-feature-settings', ['font-feature-settings']],
    ['font', 'font-variation-settings', ['font-variation-settings']],
    ['font', 'font-variant-caps', ['font-variant-caps']],
    ['font-variant', 'font-variant-numeric', ['font-variant-numeric']],
    ['border', 'border-image-source', ['border-image-source']],
    ['border', 'border-radius', []],
    ['border-radius', 'border-top-left-radius', ['border-top-left-radius']],
    ['outline', 'outline-color', ['outline-color']],
    ['background', 'background-color', ['background-color']],
    ['background', 'background-position-x', ['background-position-x']],
    ['background-position', 'background-position-y', ['background-position-y']],
    ['background', 'background-repeat-x', ['background-repeat-x']],
    ['background-repeat', 'background-repeat-y', ['background-repeat-y']],
    ['background', 'background-position', ['background-position-x', 'background-position-y']],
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

describe('Complete affected-property coverage', () => {
  it.each(['margin', 'padding', 'inset', 'flex', 'gap', 'border-radius'])(
    'establishes supported coverage for %s',
    (property) => {
      expect(hasCompleteAffectedPropertyCoverage(declaration(property))).toBe(true)
    },
  )

  it.each([
    'color',
    'COLOR',
    'width',
    'height',
    'min-width',
    'min-height',
    'max-width',
    'max-height',
    'inline-size',
    'block-size',
    'min-inline-size',
    'min-block-size',
    'max-inline-size',
    'max-block-size',
    'box-sizing',
    'aspect-ratio',
    'display',
    'position',
    'z-index',
    'float',
    'clear',
    'order',
    'background-color',
    'background-image',
    'background-size',
    'background-attachment',
    'background-origin',
    'background-clip',
    'opacity',
    'visibility',
    'box-shadow',
    'font-family',
    'font-size',
    'font-style',
    'font-weight',
    'line-height',
    'letter-spacing',
    'word-spacing',
    'text-indent',
    'text-align-last',
    'object-fit',
    'object-position',
    'transform',
    'transform-origin',
    'translate',
    'rotate',
    'scale',
    'cursor',
    'pointer-events',
    'WIDTH',
    'margin-left',
    'margin-block-start',
    'padding-top',
    'padding-inline-end',
    'top',
    'inset-inline-start',
    'flex-grow',
    'flex-wrap',
    'row-gap',
    'overflow-x',
    'align-items',
    'justify-self',
    'grid-column-start',
    'grid-row-end',
    'outline-color',
    'border-top-left-radius',
    'border-image-source',
  ])('establishes complete coverage for known longhand %s', (property) => {
    expect(hasCompleteAffectedPropertyCoverage(declaration(property))).toBe(true)
    expect(getAffectedProperties(declaration(property))).toEqual([property.toLowerCase()])
  })

  it('establishes coverage through normalized property metadata', () => {
    expect(hasCompleteAffectedPropertyCoverage(declaration(String.raw`c\\6f lor`, 'color'))).toBe(
      true,
    )
  })

  it.each([
    'font',
    'background',
    'animation',
    'transition',
    'grid',
    'mask',
    'border',
    'white-space',
    'line-clamp',
    'word-wrap',
    'all',
    'unknown-property',
    '--custom',
    '',
    String.raw`c\\6f lor`,
  ])('does not assume exhaustive coverage for %s', (property) => {
    expect(hasCompleteAffectedPropertyCoverage(declaration(property))).toBe(false)
  })
})
