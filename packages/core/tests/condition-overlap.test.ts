import type { StyleCondition } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { compareConditions } from '../src/condition-overlap.js'

const location = {
  uri: 'file:///styles.css',
  range: {
    start: { line: 0, column: 0, offset: 0 },
    end: { line: 0, column: 20, offset: 20 },
  },
}

function media(text: string, mediaType?: StyleCondition['mediaType']): StyleCondition {
  return {
    kind: 'media',
    text,
    location,
    ...(mediaType !== undefined ? { mediaType } : {}),
  }
}

function supports(text: string): StyleCondition {
  return {
    kind: 'supports',
    text,
    location,
  }
}

describe('compareConditions', () => {
  it('recognizes two unconditional contexts', () => {
    expect(compareConditions([], [])).toBe('unconditional')
  })

  it('recognizes identical authored conditions', () => {
    expect(
      compareConditions([media('@media screen', 'screen')], [media('@media screen', 'screen')]),
    ).toBe('shared-conditions')
  })

  it('identifies incompatible required media types', () => {
    const screen = media('@media screen', 'screen')
    const print = media('@media print', 'print')

    expect(compareConditions([screen], [print])).toBe('disjoint')
    expect(compareConditions([print], [screen])).toBe('disjoint')
  })

  it('identifies incompatible media types within nested contexts', () => {
    expect(
      compareConditions(
        [media('@media screen', 'screen'), supports('@supports (display: grid)')],
        [media('@media print', 'print'), supports('@supports (display: grid)')],
      ),
    ).toBe('disjoint')
  })

  it('identifies contradictory media types within an individual context', () => {
    expect(
      compareConditions([media('@media screen', 'screen'), media('@media print', 'print')], []),
    ).toBe('disjoint')
  })

  it('retains potential overlap between unconditional and conditional rules', () => {
    const conditional = [media('@media screen', 'screen')]

    expect(compareConditions([], conditional)).toBe('potentially-overlapping')
    expect(compareConditions(conditional, [])).toBe('potentially-overlapping')
  })

  it('does not assume different feature queries are disjoint', () => {
    expect(
      compareConditions([media('@media (min-width: 600px)')], [media('@media (max-width: 400px)')]),
    ).toBe('potentially-overlapping')
  })

  it('retains potential overlap for different conditions of the same media type', () => {
    expect(
      compareConditions(
        [media('@media screen and (color)', 'screen')],
        [media('@media screen and (monochrome)', 'screen')],
      ),
    ).toBe('potentially-overlapping')
  })

  it('does not assume media query lists are mutually exclusive', () => {
    expect(
      compareConditions([media('@media screen, print')], [media('@media print', 'print')]),
    ).toBe('potentially-overlapping')
  })

  it('does not infer incompatibility from negated media queries', () => {
    expect(
      compareConditions([media('@media not screen')], [media('@media screen', 'screen')]),
    ).toBe('potentially-overlapping')
  })

  it('retains potential overlap for different condition kinds', () => {
    expect(
      compareConditions([media('@media (color)')], [supports('@supports (display: grid)')]),
    ).toBe('potentially-overlapping')
  })

  it('recognizes shared nested conditional contexts', () => {
    const conditions = [media('@media screen', 'screen'), supports('@supports (display: grid)')]

    expect(compareConditions(conditions, conditions)).toBe('shared-conditions')
  })
})
