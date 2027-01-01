import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeAttributeObjectEvidence } from '../src/attribute-object-evidence.js'
import { createSvelteSource } from '../src/source.js'

function analyze(expression: string) {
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

  return analyzeAttributeObjectEvidence(node.expression, source)
}

describe('analyzeAttributeObjectEvidence', () => {
  describe('absent class properties', () => {
    it.each([
      '{}',
      "{ id: 'card' }",
      "{ title: 'class' }",
      "{ ['id']: 'card' }",
      "{ ...{ id: 'card' } }",
      "({ id: 'card' } as Record<string, string>)",
    ])('establishes class property absence for %s', (expression) => {
      expect(analyze(expression)).toEqual({
        presence: 'absent',
        evidence: createClassEvidence([], [], true),
        competingProperties: 'absent',
      })
    })
  })

  describe('present class properties', () => {
    it.each([
      ["{ class: 'card' }", ['card']],
      ["{ 'class': 'card active' }", ['card', 'active']],
      ["{ ['class']: 'card' }", ['card']],
      ["{ ['cl' + 'ass']: 'card' }", ['card']],
      ["{ [`class`]: 'card' }", ['card']],
      ["{ class: ['card', 'active'] }", ['card', 'active']],
      ['{ class: { card: true } }', ['card']],
      ["{ class: ['card', { card: false }] }", []],
      ["{ class: '' }", []],
      ['{ class: null }', []],
      ['{ class: void value }', []],
      ['{ class: false }', ['false']],
      ['{ class: true }', ['true']],
      ['{ class: 0 }', ['0']],
      ['{ class: 42 }', ['42']],
      ["({ class: 'card' } as Record<string, string>)", ['card']],
    ])('establishes class property membership for %s', (expression, names) => {
      expect(analyze(expression)).toEqual({
        presence: 'present',
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'absent',
      })
    })
  })

  describe('known replacement order', () => {
    it.each([
      ["{ class: 'card', class: 'active' }", ['active']],
      ["{ class: 'card', ...{ class: 'active' } }", ['active']],
      ["{ ...{ class: 'card' }, class: 'active' }", ['active']],
      ["{ ...{ ...{ class: 'card' } } }", ['card']],
      ["{ class: 'card', ...{ id: 'active' } }", ['card']],
      ["{ class: 'card', ...{} }", ['card']],
      ["{ class: 'card', ...{ class: null } }", []],
      ["{ class: 'card', ['class']: 'active' }", ['active']],
    ])('resolves replacement order for %s', (expression, names) => {
      expect(analyze(expression)).toEqual({
        presence: 'present',
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'absent',
      })
    })
  })

  describe('unknown class property presence', () => {
    it.each([
      'attributes',
      'getAttributes()',
      'object.attributes',
      '{ ...attributes }',
      "{ [key]: 'card' }",
      "{ ...{ ...attributes }, id: 'card' }",
      '{ __proto__: prototype }',
    ])('preserves unknown property presence for %s', (expression) => {
      expect(analyze(expression)).toEqual({
        presence: 'unknown',
        evidence: createClassEvidence([], [], false),
        competingProperties: 'unknown',
      })
    })
  })

  describe('uncertain class property replacement', () => {
    it.each([
      "{ class: 'card', ...attributes }",
      "{ class: 'card', [key]: value }",
      "{ class: 'card', ...{ ...attributes } }",
    ])('downgrades earlier membership for %s', (expression) => {
      expect(analyze(expression)).toEqual({
        presence: 'present',
        evidence: createClassEvidence([], ['card'], false),
        competingProperties: 'unknown',
      })
    })

    it.each([
      "{ ...attributes, class: 'card' }",
      "{ [key]: value, class: 'card' }",
      "{ ...{ ...attributes }, class: 'card' }",
      "{ class: 'active', ...attributes, class: 'card' }",
    ])('preserves a subsequent explicit class value for %s', (expression) => {
      expect(analyze(expression)).toEqual({
        presence: 'present',
        evidence: createClassEvidence(['card'], [], true),
        competingProperties: 'unknown',
      })
    })
  })

  describe('competing class properties', () => {
    it.each(['className', 'classname', 'CLASS', 'Class', 'CLASSNAME'])(
      'recognizes competing property %s',
      (name) => {
        expect(analyze(`{ ${name}: 'card' }`)).toEqual({
          presence: 'absent',
          evidence: createClassEvidence([], [], true),
          competingProperties: 'present',
        })
      },
    )

    it('retains exact class evidence independently of competing properties', () => {
      expect(analyze("{ class: 'card', className: 'active' }")).toEqual({
        presence: 'present',
        evidence: createClassEvidence(['card'], [], true),
        competingProperties: 'present',
      })
    })

    it('retains known competing property presence across unknown spreads', () => {
      expect(analyze("{ className: 'card', ...attributes }")).toEqual({
        presence: 'unknown',
        evidence: createClassEvidence([], [], false),
        competingProperties: 'present',
      })
    })

    it('recognizes computed competing property names', () => {
      expect(analyze("{ ['class' + 'Name']: 'card' }")).toEqual({
        presence: 'absent',
        evidence: createClassEvidence([], [], true),
        competingProperties: 'present',
      })
    })
  })

  describe('unsupported and conditional class values', () => {
    it.each([
      '{ class: value }',
      '{ class: undefined }',
      '{ get class() { return value } }',
      '{ class() { return value } }',
      '{ set class(value) {} }',
    ])('preserves present but incomplete membership for %s', (expression) => {
      expect(analyze(expression)).toEqual({
        presence: 'present',
        evidence: createClassEvidence([], [], false),
        competingProperties: 'absent',
      })
    })

    it('preserves conditional class membership', () => {
      expect(analyze("{ class: active ? 'card' : 'label' }")).toEqual({
        presence: 'present',
        evidence: createClassEvidence([], ['card', 'label'], true),
        competingProperties: 'absent',
      })
    })

    it('preserves independently established string membership', () => {
      expect(analyze('{ class: `card ${value}` }')).toEqual({
        presence: 'present',
        evidence: createClassEvidence(['card'], [], false),
        competingProperties: 'absent',
      })
    })
  })
})
