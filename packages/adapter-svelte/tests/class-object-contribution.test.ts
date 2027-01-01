import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { applyClassContributions } from '../src/class-contribution.js'
import { collectObjectClassContributions } from '../src/class-object-contribution.js'
import { resolveObjectLiteral } from '../src/object-properties.js'

function collect(expression: string) {
  const root = parse(`<script lang="ts"></script>{(${expression})}`, { modern: true })

  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected expression tag')
  }

  const object = resolveObjectLiteral(node.expression)

  if (!object) {
    throw new Error('Expected object expression')
  }

  return collectObjectClassContributions(object)
}

function analyze(expression: string, initial: readonly string[] = []) {
  return applyClassContributions(createClassEvidence(initial, [], true), collect(expression))
}

describe('collectObjectClassContributions', () => {
  it('handles an empty object', () => {
    expect(collect('{}')).toEqual([])
  })

  it.each([
    'true',
    '1',
    '-1',
    "'active'",
    '42n',
    '[]',
    '{}',
    '() => false',
    '!false',
    'typeof state',
  ])('enables a class for truthy value %s', (value) => {
    expect(collect(`{ card: ${value} }`)).toEqual([{ kind: 'enable', names: ['card'] }])
  })

  it.each(['false', '!true', '!1'])('disables a class for strict false value %s', (value) => {
    expect(collect(`{ card: ${value} }`)).toEqual([{ kind: 'disable', names: ['card'] }])
  })

  it.each(['null', '0', '-0', '0n', "''", 'void 0'])('ignores other falsy value %s', (value) => {
    expect(collect(`{ card: ${value} }`)).toEqual([])
  })

  it.each(['state', 'state.active', 'resolve()'])('preserves uncertainty for %s', (value) => {
    expect(collect(`{ card: ${value} }`)).toEqual([{ kind: 'uncertain', names: ['card'] }])
  })

  it('ignores empty property names', () => {
    expect(collect("{ '': true }")).toEqual([])
  })

  it('preserves multi-token property names', () => {
    expect(collect("{ 'card active': true }")).toEqual([{ kind: 'enable', names: ['card active'] }])
  })

  it('recognizes methods as truthy', () => {
    expect(collect('{ card() { return false } }')).toEqual([{ kind: 'enable', names: ['card'] }])
  })

  it.each(['{ get card() { return true } }', '{ set card(value) { /* ignored */ } }'])(
    'preserves accessor uncertainty in %s',
    (expression) => {
      expect(collect(expression)).toEqual([{ kind: 'uncertain', names: ['card'] }])
    },
  )

  it('preserves duplicate property overwrite semantics', () => {
    expect(collect('{ card: true, card: false }')).toEqual([{ kind: 'disable', names: ['card'] }])
  })

  it('preserves JavaScript property enumeration order', () => {
    expect(collect("{ '2 active': true, 2: false }")).toEqual([
      { kind: 'disable', names: ['2'] },
      { kind: 'enable', names: ['2 active'] },
    ])
  })

  it('preserves uncertainty from unknown spreads', () => {
    expect(collect('{ card: true, ...state }')).toEqual([
      { kind: 'uncertain', names: ['card'] },
      { kind: 'unknown' },
    ])
  })

  it('preserves uncertainty from prototype setters', () => {
    expect(collect('{ __proto__: state, card: true }')).toEqual([
      { kind: 'enable', names: ['card'] },
      { kind: 'unknown' },
    ])
  })

  it.each(['\v', '\u00a0', '\ufeff'])(
    'preserves uncertainty for removal using non-CSS whitespace %j',
    (separator) => {
      const name = JSON.stringify(`card${separator}active`)

      expect(collect(`{ [${name}]: false }`)).toEqual([{ kind: 'unknown' }])
    },
  )

  it.each(['\v', '\u00a0', '\ufeff'])(
    'preserves uncertainty for unknown values using non-CSS whitespace %j',
    (separator) => {
      const name = JSON.stringify(`card${separator}active`)

      expect(collect(`{ [${name}]: state }`)).toEqual([{ kind: 'unknown' }])
    },
  )
})

describe('object class membership', () => {
  it('removes previously established classes', () => {
    expect(analyze('{ card: false }', ['card', 'active'])).toEqual(
      createClassEvidence(['active'], [], true),
    )
  })

  it('retains previously established classes for other falsy values', () => {
    expect(analyze('{ card: 0 }', ['card'])).toEqual(createClassEvidence(['card'], [], true))
  })

  it('removes overlapping class names in property order', () => {
    expect(analyze("{ 'card active': true, card: false }")).toEqual(
      createClassEvidence(['active'], [], true),
    )
  })

  it('restores previously removed class names', () => {
    expect(analyze("{ card: false, 'card active': true }", ['card'])).toEqual(
      createClassEvidence(['card', 'active'], [], true),
    )
  })

  it('applies duplicate property overwrites before membership evaluation', () => {
    expect(analyze('{ card: false, card: 0 }', ['card'])).toEqual(
      createClassEvidence(['card'], [], true),
    )
  })

  it('applies integer property ordering before membership evaluation', () => {
    expect(analyze("{ '2 active': true, 2: false }")).toEqual(
      createClassEvidence(['2', 'active'], [], true),
    )
  })

  it('downgrades established classes with unknown values', () => {
    expect(analyze('{ card: state }', ['card', 'active'])).toEqual(
      createClassEvidence(['active'], ['card'], true),
    )
  })

  it('preserves incomplete evidence for unknown object spreads', () => {
    expect(analyze('{ card: true, ...state }', ['active'])).toEqual(
      createClassEvidence([], ['card', 'active'], false),
    )
  })
})
