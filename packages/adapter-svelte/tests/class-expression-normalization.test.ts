import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import {
  analyzeClassExpressionEvidence,
  type ClassExpressionNormalization,
} from '../src/class-expression-evidence.js'
import { createSvelteSource } from '../src/source.js'

function analyze(
  expression: string,
  normalization: ClassExpressionNormalization = 'spread-falsy-uncertain',
) {
  const source = createSvelteSource({
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content: `<script lang="ts"></script>{(${expression})}`,
  })

  const root = parse(source.content, { modern: true })
  const node = root.fragment.nodes[0]

  if (node?.type !== 'ExpressionTag') {
    throw new Error('Expected an expression tag')
  }

  return analyzeClassExpressionEvidence(node.expression, source, normalization)
}

describe('class expression normalization', () => {
  describe('falsy primitive values', () => {
    it.each([
      ['false', 'false'],
      ['0', '0'],
      ['-0', '0'],
      ['+0', '0'],
      ['0n', '0'],
      ['!true', 'false'],
      ['![]', 'false'],
      ['!1', 'false'],
    ])('preserves rendering uncertainty for %s', (expression, name) => {
      expect(analyze(expression)).toEqual(createClassEvidence([], [name], true))
    })
  })

  describe('unaffected direct values', () => {
    it.each([
      ["'false'", ['false']],
      ["'0'", ['0']],
      ["'NaN'", ['NaN']],
      ['`false`', ['false']],
      ['`0`', ['0']],
      ["'fal' + 'se'", ['false']],
      ['true', ['true']],
      ['42', ['42']],
      ['-42', ['-42']],
      ['42n', ['42']],
      ['!false', ['true']],
      ['null', []],
      ['void value', []],
      ["''", []],
    ])('preserves membership for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('collection isolation', () => {
    it.each([
      ["['false', '0']", ['false', '0']],
      ['[false, 0, 42]', ['42']],
      ['[true, false, 0n, 42n]', []],
      ["['base', false, 0]", ['base']],
      ["['base', !true]", ['base']],
      ["['base', { base: false }]", []],
      ["['base', { base: 0 }]", ['base']],
      ["['base', { false: true }]", ['base', 'false']],
      ["['base', { '0': true }]", ['base', '0']],
      ["[...['false', '0']]", ['false', '0']],
      ["[['false'], ['0']]", ['false', '0']],
    ])('preserves collection semantics for %s', (expression, names) => {
      expect(analyze(expression)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('recursive expression alternatives', () => {
    it.each([
      ["condition ? false : 'card'", [], ['false', 'card']],
      ["condition ? 0 : 'card'", [], ['0', 'card']],
      ["condition ? false : 'false'", [], ['false']],
      ["condition ? 'false' : 'false'", ['false'], []],
      ["true ? false : 'card'", [], ['false']],
      ["false ? 'card' : 0", [], ['0']],
      ["false && 'card'", [], ['false']],
      ["0 && 'card'", [], ['0']],
      ["false || 'card'", ['card'], []],
      ["0 || 'card'", ['card'], []],
      ["false ?? 'card'", [], ['false']],
      ["0 ?? 'card'", [], ['0']],
      ["null ?? 'card'", ['card'], []],
      ["condition && 'card'", [], ['false', '0', 'NaN', 'card']],
      ["[condition && 'card']", [], ['card']],
      ['!value', [], ['true', 'false']],
      ['delete object.property', [], ['true', 'false']],
      ['false as boolean', [], ['false']],
      ['0 as number', [], ['0']],
    ])('propagates normalization through %s', (expression, established, possible) => {
      expect(analyze(expression)).toEqual(createClassEvidence(established, possible, true))
    })
  })

  describe('incomplete expressions', () => {
    it.each(['value', 'getClasses()', '+value', '-value'])(
      'preserves incomplete membership for %s',
      (expression) => {
        expect(analyze(expression)).toEqual(createClassEvidence([], [], false))
      },
    )

    it('retains independently established string membership', () => {
      expect(analyze('`card ${value}`')).toEqual(createClassEvidence(['card'], [], false))
    })
  })

  describe('default normalization compatibility', () => {
    it.each([
      ['false', 'false'],
      ['0', '0'],
      ['-0', '0'],
      ['0n', '0'],
      ['!true', 'false'],
    ])('preserves established direct membership for %s', (expression, name) => {
      expect(analyze(expression, 'direct')).toEqual(createClassEvidence([name], [], true))
    })
  })
})
