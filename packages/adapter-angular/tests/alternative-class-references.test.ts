import type { ClassReference, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { mergeAlternativeClassReferences } from '../src/alternative-class-references.js'

function location(start: number, end: number, uri = 'file:///card.html'): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function named(
  name: string,
  start = 0,
  kind: 'static' | 'possible' = 'static',
  component?: SourceLocation,
): ClassReference {
  return {
    kind,
    name,
    location: location(start, start + name.length),
    ...(component === undefined ? {} : { component }),
  }
}

function unresolved(expression: string, start = 0): ClassReference {
  return {
    kind: 'unresolved',
    expression,
    location: location(start, start + expression.length),
  }
}

describe('mergeAlternativeClassReferences', () => {
  it('returns no references without alternatives', () => {
    expect(mergeAlternativeClassReferences([])).toEqual([])
  })

  it('returns no references for empty alternatives', () => {
    expect(mergeAlternativeClassReferences([[], []])).toEqual([])
  })

  it('preserves a single static interpretation', () => {
    const reference = named('card')

    expect(mergeAlternativeClassReferences([[reference]])).toEqual([reference])
  })

  it('preserves static references shared by all alternatives', () => {
    expect(mergeAlternativeClassReferences([[named('card')], [named('card')]])).toEqual([
      named('card'),
    ])
  })

  it('downgrades references absent from an alternative', () => {
    expect(mergeAlternativeClassReferences([[named('card')], []])).toEqual([
      named('card', 0, 'possible'),
    ])
  })

  it('downgrades references with conflicting certainty', () => {
    expect(
      mergeAlternativeClassReferences([[named('card')], [named('card', 0, 'possible')]]),
    ).toEqual([named('card', 0, 'possible')])
  })

  it('preserves possible references shared by all alternatives', () => {
    const reference = named('card', 0, 'possible')

    expect(mergeAlternativeClassReferences([[reference], [reference]])).toEqual([reference])
  })

  it('does not inflate certainty through duplicate occurrences', () => {
    const reference = named('card')

    expect(mergeAlternativeClassReferences([[reference, reference], []])).toEqual([
      named('card', 0, 'possible'),
    ])
  })

  it('deduplicates static occurrences within each alternative', () => {
    const reference = named('card')

    expect(
      mergeAlternativeClassReferences([
        [reference, reference],
        [reference, reference],
      ]),
    ).toEqual([reference])
  })

  it('preserves uncertainty within an individual alternative', () => {
    expect(
      mergeAlternativeClassReferences([
        [named('card'), named('card', 0, 'possible')],
        [named('card')],
      ]),
    ).toEqual([named('card', 0, 'possible')])
  })

  it('requires static certainty across more than two alternatives', () => {
    expect(mergeAlternativeClassReferences([[named('card')], [named('card')], []])).toEqual([
      named('card', 0, 'possible'),
    ])
  })

  it('preserves repeated authored tokens at different offsets', () => {
    const references = [named('card'), named('card', 10)]

    expect(mergeAlternativeClassReferences([references, references])).toEqual(references)
  })

  it('preserves different names at the same authored location', () => {
    expect(mergeAlternativeClassReferences([[named('card')], [named('item')]])).toEqual([
      named('card', 0, 'possible'),
      named('item', 0, 'possible'),
    ])
  })

  it('preserves different source ranges with the same start offset', () => {
    const short = named('card')
    const long = { ...short, location: location(0, 10) }

    expect(mergeAlternativeClassReferences([[long], [short]])).toEqual([
      { ...short, kind: 'possible' },
      { ...long, kind: 'possible' },
    ])
  })

  it('distinguishes source documents', () => {
    const first = named('card')
    const second = {
      ...first,
      location: location(0, 4, 'file:///other.html'),
    }

    expect(mergeAlternativeClassReferences([[first], [second]])).toEqual([
      { ...first, kind: 'possible' },
      { ...second, kind: 'possible' },
    ])
  })

  it('preserves equivalent component ownership', () => {
    const first = named('card', 0, 'static', location(10, 30, 'file:///card.ts'))
    const second = named('card', 0, 'static', location(10, 30, 'file:///card.ts'))

    expect(mergeAlternativeClassReferences([[first], [second]])).toEqual([first])
  })

  it('distinguishes different component owners in the same document', () => {
    const first = named('card', 0, 'static', location(10, 30, 'file:///card.ts'))
    const second = named('card', 0, 'static', location(40, 60, 'file:///card.ts'))

    expect(mergeAlternativeClassReferences([[first], [second]])).toEqual([
      { ...first, kind: 'possible' },
      { ...second, kind: 'possible' },
    ])
  })

  it('distinguishes component owners in different documents', () => {
    const first = named('card', 0, 'static', location(10, 30, 'file:///card.ts'))
    const second = named('card', 0, 'static', location(10, 30, 'file:///other.ts'))

    expect(mergeAlternativeClassReferences([[first], [second]])).toEqual([
      { ...first, kind: 'possible' },
      { ...second, kind: 'possible' },
    ])
  })

  it('distinguishes owned and unowned references', () => {
    const owner = location(10, 30, 'file:///card.ts')

    expect(
      mergeAlternativeClassReferences([[named('card')], [named('card', 0, 'static', owner)]]),
    ).toEqual([named('card', 0, 'possible'), named('card', 0, 'possible', owner)])
  })

  it('deduplicates equivalent unresolved expressions', () => {
    expect(
      mergeAlternativeClassReferences([[unresolved('variant')], [unresolved('variant')]]),
    ).toEqual([unresolved('variant')])
  })

  it('preserves unresolved expressions absent from an alternative', () => {
    expect(mergeAlternativeClassReferences([[unresolved('variant')], []])).toEqual([
      unresolved('variant'),
    ])
  })

  it('preserves different unresolved expressions', () => {
    expect(mergeAlternativeClassReferences([[unresolved('first')], [unresolved('other')]])).toEqual(
      [unresolved('first'), unresolved('other')],
    )
  })

  it('distinguishes unresolved expressions from named references', () => {
    expect(mergeAlternativeClassReferences([[named('card')], [unresolved('card')]])).toEqual([
      named('card', 0, 'possible'),
      unresolved('card'),
    ])
  })

  it('orders references by authored source offsets', () => {
    expect(
      mergeAlternativeClassReferences([
        [named('surface', 20), named('card')],
        [unresolved('variant', 10)],
      ]),
    ).toEqual([
      named('card', 0, 'possible'),
      unresolved('variant', 10),
      named('surface', 20, 'possible'),
    ])
  })

  it('does not modify the original interpretations', () => {
    const reference = Object.freeze(named('card'))
    const alternative = Object.freeze([reference])
    const alternatives = Object.freeze([alternative, Object.freeze([])])

    expect(mergeAlternativeClassReferences(alternatives)).toEqual([named('card', 0, 'possible')])
    expect(reference.kind).toBe('static')
    expect(alternative).toEqual([named('card')])
  })
})
