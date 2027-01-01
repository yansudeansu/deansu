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

  if (node?.type !== 'Attribute' || node.name !== 'class') {
    throw new Error('Expected a class attribute')
  }

  return analyzeClassAttributeEvidence(node, source)
}

describe('analyzeClassAttributeEvidence', () => {
  describe('static attributes', () => {
    it.each([
      { attribute: 'class', names: [] },
      { attribute: 'class=""', names: [] },
      { attribute: 'class=" "', names: [] },
      { attribute: 'class=card', names: ['card'] },
      { attribute: 'class="card active"', names: ['card', 'active'] },
      { attribute: "class='card active'", names: ['card', 'active'] },
      { attribute: 'class="card card"', names: ['card'] },
      { attribute: 'class="card&#32;active"', names: ['card', 'active'] },
      { attribute: 'class="card&nbsp;active"', names: ['card\u00a0active'] },
    ])('resolves $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('single-expression attributes', () => {
    it.each([
      { attribute: "class={'card'}", names: ['card'] },
      { attribute: `class="{'card'}"`, names: ['card'] },
      { attribute: 'class={false}', names: ['false'] },
      { attribute: 'class="{false}"', names: ['false'] },
      { attribute: 'class={0}', names: ['0'] },
      { attribute: 'class={null}', names: [] },
      { attribute: "class={['card', 'active']}", names: ['card', 'active'] },
      { attribute: `class="{['card', 'active']}"`, names: ['card', 'active'] },
      { attribute: 'class={{ card: true, active: false }}', names: ['card'] },
      { attribute: "class={['card', { card: false }]}", names: [] },
    ])('preserves expression semantics for $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })

    it('preserves conditional membership', () => {
      expect(analyze("class={condition ? 'card' : 'active'}")).toEqual(
        createClassEvidence([], ['card', 'active'], true),
      )
    })

    it('preserves unresolved membership', () => {
      expect(analyze('class={value}')).toEqual(createClassEvidence([], [], false))
    })
  })

  describe('complete mixed interpolation', () => {
    it.each([
      { attribute: 'class="card {false}"', names: ['card', 'false'] },
      { attribute: 'class="card {true}"', names: ['card', 'true'] },
      { attribute: 'class="card {0}"', names: ['card', '0'] },
      { attribute: 'class="card {null}"', names: ['card'] },
      { attribute: 'class="card {void value}"', names: ['card'] },
      { attribute: `class="card-{'active'}"`, names: ['card-active'] },
      { attribute: `class="{'card'}-{'active'}"`, names: ['card-active'] },
      { attribute: `class="{'card'} {'active'}"`, names: ['card', 'active'] },
      { attribute: `class="card{''}-active"`, names: ['card-active'] },
      { attribute: 'class="card{null}-active"', names: ['card-active'] },
      { attribute: `class="base {['card', 'active']}"`, names: ['base', 'card,active'] },
      { attribute: `class="base {['card', null, 'active']}"`, names: ['base', 'card,,active'] },
      { attribute: `class="card&#32;{'active'}"`, names: ['card', 'active'] },
      { attribute: `class="card&nbsp;{'active'}"`, names: ['card\u00a0active'] },
      { attribute: `class="base {condition ? 'card' : 'card'}"`, names: ['base', 'card'] },
    ])('composes $attribute before tokenization', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('incomplete mixed interpolation', () => {
    it.each([
      { attribute: 'class="card {value}"', names: ['card'] },
      { attribute: 'class="card-{value}"', names: [] },
      { attribute: 'class="{value}-card active"', names: ['active'] },
      { attribute: 'class="card {value} active"', names: ['card', 'active'] },
      { attribute: 'class="{value} card {other}"', names: ['card'] },
      { attribute: 'class="{value}card{other}"', names: [] },
      { attribute: 'class="card card{value}"', names: ['card'] },
      { attribute: 'class="{value}card card"', names: ['card'] },
      { attribute: 'class="card {{ active: true }}"', names: ['card'] },
      { attribute: `class="card {['active', value]}"`, names: ['card'] },
      { attribute: `class="base {condition ? 'card' : 'active'}"`, names: ['base'] },
      { attribute: 'class="card&nbsp;{value}"', names: [] },
      { attribute: 'class="card&#32;{value}"', names: ['card'] },
    ])('preserves independent membership in $attribute', ({ attribute, names }) => {
      expect(analyze(attribute)).toEqual(createClassEvidence(names, [], false))
    })
  })

  describe('analysis budgets', () => {
    it('accepts ordinary multi-fragment interpolation', () => {
      const value = Array.from({ length: 32 }, () => "{'card'} ").join('')

      expect(analyze(`class="${value}"`)).toEqual(createClassEvidence(['card'], [], true))
    })

    it('bounds total interpolation fragments', () => {
      const value = Array.from({ length: 1025 }, () => "{'card'} ").join('')

      expect(analyze(`class="${value}"`)).toEqual(createClassEvidence([], [], false))
    })

    it('accepts static text at the length limit', () => {
      const value = 'a'.repeat(65536)

      expect(analyze(`class="${value}"`)).toEqual(createClassEvidence([value], [], true))
    })

    it('bounds total resolved string length', () => {
      const value = 'a'.repeat(65537)

      expect(analyze(`class="${value}"`)).toEqual(createClassEvidence([], [], false))
    })

    it('counts composed fragments toward the length limit', () => {
      const left = 'a'.repeat(32768)
      const right = 'b'.repeat(32769)

      expect(analyze(`class="${left}{'${right}'}"`)).toEqual(createClassEvidence([], [], false))
    })
  })
})
