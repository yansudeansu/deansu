import type { StyleCondition, StylesheetLimitation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { evaluateStylesheetActivation } from '../src/contextual-applicability.js'
import { createSourceLocationResolver } from '../src/source.js'

const location = createSourceLocationResolver({
  uri: 'file:///project/index.html',
  languageId: 'html',
  content: 'screen',
})(0, 6)

const condition: StyleCondition = {
  kind: 'media',
  text: 'screen',
  mediaType: 'screen',
  location,
}

function limitation(kind: StylesheetLimitation['kind']): StylesheetLimitation {
  return {
    kind,
    location,
    reason: 'Authored stylesheet limitation',
  }
}

describe('Authored stylesheet activation', () => {
  it('does not introduce a restriction without applicability evidence', () => {
    expect(evaluateStylesheetActivation(undefined)).toBe('match')
  })

  it('recognizes an unrestricted stylesheet', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [],
        limitations: [],
      }),
    ).toBe('match')
  })

  it('preserves authored media conditions', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [condition],
        limitations: [],
      }),
    ).toBe('conditional')
  })

  it.each(['disabled', 'inert'] as const)('excludes authored %s stylesheets', (kind) => {
    expect(
      evaluateStylesheetActivation({
        conditions: [],
        limitations: [limitation(kind)],
      }),
    ).toBe('no-match')
  })

  it('preserves alternate stylesheet activation as conditional', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [],
        limitations: [limitation('alternate')],
      }),
    ).toBe('conditional')
  })

  it('preserves unsupported activation semantics', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [],
        limitations: [limitation('unsupported')],
      }),
    ).toBe('unsupported')
  })

  it('preserves established inactivity alongside media conditions', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [condition],
        limitations: [limitation('disabled')],
      }),
    ).toBe('no-match')
  })

  it('preserves established inactivity alongside unsupported limitations', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [],
        limitations: [limitation('unsupported'), limitation('inert')],
      }),
    ).toBe('no-match')
  })

  it('evaluates combined limitations independently of their order', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [],
        limitations: [limitation('inert'), limitation('unsupported')],
      }),
    ).toBe('no-match')
  })

  it('does not turn unsupported activation into a conditional match', () => {
    expect(
      evaluateStylesheetActivation({
        conditions: [condition],
        limitations: [limitation('unsupported')],
      }),
    ).toBe('unsupported')
  })
})
