import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeClassAttributeEvidence } from '../src/class-attribute-evidence.js'
import { createSvelteSource } from '../src/source.js'

function analyze(attribute: string) {
  const source = createSvelteSource({
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content: `<div ${attribute}></div>`,
  })

  const root = parse(source.content, { modern: true })
  const element = root.fragment.nodes[0]

  if (element?.type !== 'RegularElement') {
    throw new Error('Expected a regular element')
  }

  const node = element.attributes[0]

  if (node?.type !== 'Attribute') {
    throw new Error('Expected an attribute')
  }

  return analyzeClassAttributeEvidence(node, source, 'direct', 'coerced')
}

describe('coerced class attribute evidence', () => {
  describe('static attributes', () => {
    it.each([
      { attribute: 'CLASS', names: [] },
      { attribute: 'CLASS=""', names: [] },
      { attribute: 'CLASS=" "', names: [] },
      { attribute: 'CLASS=card', names: ['card'] },
      { attribute: 'CLASS="card active"', names: ['card', 'active'] },
      { attribute: 'Class="card active"', names: ['card', 'active'] },
      { attribute: 'cLaSs="card card"', names: ['card'] },
      { attribute: 'CLASS="card&#32;active"', names: ['card', 'active'] },
      { attribute: 'CLASS="card&nbsp;active"', names: ['card\u00a0active'] },
    ])('resolves $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('primitive conversion', () => {
    it.each([
      { attribute: "CLASS={'card'}", names: ['card'] },
      { attribute: `CLASS="{'card'}"`, names: ['card'] },
      { attribute: 'CLASS={false}', names: ['false'] },
      { attribute: 'CLASS={true}', names: ['true'] },
      { attribute: 'CLASS={0}', names: ['0'] },
      { attribute: 'CLASS={42}', names: ['42'] },
      { attribute: 'CLASS={42n}', names: ['42'] },
      { attribute: 'CLASS={null}', names: [] },
      { attribute: 'CLASS={void value}', names: [] },
      { attribute: 'CLASS={!true}', names: ['false'] },
      { attribute: 'CLASS={!false}', names: ['true'] },
    ])('converts $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('array conversion without collection normalization', () => {
    it.each([
      { attribute: 'CLASS={[]}', names: [] },
      { attribute: "CLASS={['card']}", names: ['card'] },
      { attribute: "CLASS={['card', 'active']}", names: ['card,active'] },
      { attribute: `CLASS="{['card', 'active']}"`, names: ['card,active'] },
      { attribute: "CLASS={['card', ' active']}", names: ['card,', 'active'] },
      { attribute: "CLASS={['card active', 'label']}", names: ['card', 'active,label'] },
      { attribute: "CLASS={['card', null, 'active']}", names: ['card,,active'] },
      { attribute: 'CLASS={[false, true, 0, 42]}', names: ['false,true,0,42'] },
      { attribute: "CLASS={[['card', 'active'], 'label']}", names: ['card,active,label'] },
      { attribute: 'CLASS={[,,]}', names: [','] },
    ])('stringifies $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('mixed interpolation', () => {
    it.each([
      { attribute: 'CLASS="card {false}"', names: ['card', 'false'] },
      { attribute: 'CLASS="card {null}"', names: ['card'] },
      { attribute: `CLASS="card-{'active'}"`, names: ['card-active'] },
      { attribute: `CLASS="base {['card', 'active']}"`, names: ['base', 'card,active'] },
      { attribute: `CLASS="{'card'} {'active'}"`, names: ['card', 'active'] },
    ])('composes $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('unsupported conversion', () => {
    it.each([
      'CLASS={value}',
      'CLASS={{card: true}}',
      'CLASS={{card: false}}',
      'CLASS={{toString() { return "card" }}}',
      "CLASS={['card', value]}",
      "CLASS={[...['card', 'active']]}",
      "CLASS={condition ? 'card' : 'active'}",
      'CLASS={getValue()}',
    ])('retains uncertainty for %s', (attribute) => {
      expect(analyze(attribute)).toEqual(createClassEvidence([], [], false))
    })

    it('preserves independent mixed interpolation membership', () => {
      expect(analyze('CLASS="card {value} active"')).toEqual(
        createClassEvidence(['card', 'active'], [], false),
      )
    })

    it('does not establish tokens touching unresolved fragments', () => {
      expect(analyze('CLASS="card-{value}"')).toEqual(createClassEvidence([], [], false))
    })
  })

  describe('analysis budgets', () => {
    it('accepts strings at the length limit', () => {
      const value = 'a'.repeat(65536)

      expect(analyze(`CLASS="${value}"`)).toEqual(createClassEvidence([value], [], true))
    })

    it('bounds resolved expression length', () => {
      const value = 'a'.repeat(65537)

      expect(analyze(`CLASS={${JSON.stringify(value)}}`)).toEqual(
        createClassEvidence([], [], false),
      )
    })

    it('bounds interpolation fragments', () => {
      const value = Array.from({ length: 1025 }, () => "{'card'} ").join('')

      expect(analyze(`CLASS="${value}"`)).toEqual(createClassEvidence([], [], false))
    })
  })
})
