import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeOrderedClassAttributes } from '../src/class-attribute-order.js'
import { applyClassDirectiveEvidence } from '../src/class-directive-evidence.js'
import { createSvelteSource } from '../src/source.js'

function analyze(attributes: string, mayHaveScopeHash = false) {
  const source = createSvelteSource({
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content: `<div ${attributes}></div>`,
  })

  const root = parse(source.content, { modern: true })
  const element = root.fragment.nodes[0]

  if (element?.type !== 'RegularElement') {
    throw new Error('Expected a regular element')
  }

  const ordered = analyzeOrderedClassAttributes(element, source, mayHaveScopeHash)

  return {
    intermediate: ordered.evidence,
    final: applyClassDirectiveEvidence(element, ordered.evidence),
  }
}

describe('rendering-aware class normalization', () => {
  describe('ordinary rendering paths', () => {
    it.each([
      ['class={false}', ['false']],
      ['class={0}', ['0']],
      ['class={false} {...{id: "example"}}', ['false']],
      ['class={0} {...{id: "example"}}', ['0']],
      ['{...{class: false}}', ['false']],
      ['{...{class: 0}}', ['0']],
      ['class={false} class:active={true}', ['false']],
      ['class={0} class:active={true}', ['0']],
      ['class', []],
      ['class {...{id: "example"}}', ['true']],
    ])('preserves direct membership in %s', (attributes, names) => {
      expect(analyze(attributes).intermediate).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('spread rendering with directives', () => {
    it.each([
      ['class={false} {...{id: "example"}}', 'false'],
      ['class={0} {...{id: "example"}}', '0'],
      ['{...{class: false}}', 'false'],
      ['{...{class: 0}}', '0'],
      ['{...{class: -0}}', '0'],
      ['{...{class: 0n}}', '0'],
      ['{...{class: !true}}', 'false'],
    ])('preserves primitive uncertainty in %s', (attributes, name) => {
      const result = analyze(`${attributes} class:active={true}`)

      expect(result.intermediate).toEqual(createClassEvidence([], [name], true))

      expect(result.final).toEqual(createClassEvidence(['active'], [name], true))
    })
  })

  describe('string and collection isolation', () => {
    it.each([
      [`class={'false'} {...{id: 'example'}}`, ['false']],
      [`class="false" {...{id: 'example'}}`, ['false']],
      [`class="card {false}" {...{id: 'example'}}`, ['card', 'false']],
      [`class="card {0}" {...{id: 'example'}}`, ['card', '0']],
      [`{...{class: 'false'}}`, ['false']],
      [`{...{class: '0'}}`, ['0']],
      [`{...{class: ['false', '0']}}`, ['false', '0']],
      [`{...{class: [false, 0, 42]}}`, ['42']],
      [`{...{class: true}}`, ['true']],
      [`{...{class: null}}`, []],
    ])('preserves unaffected membership in %s', (attributes, names) => {
      const result = analyze(`${attributes} class:active={true}`)

      expect(result.intermediate).toEqual(createClassEvidence(names, [], true))

      expect(result.final).toEqual(createClassEvidence([...names, 'active'], [], true))
    })
  })

  describe('potential scope hashes', () => {
    it.each([
      ['class', [], ['true']],
      ['class=""', [], []],
      ['class="card"', ['card'], []],
      ['class {...{id: "example"}}', ['true'], []],
      ['class={false} {...{id: "example"}}', [], ['false']],
      ['class={0} {...{id: "example"}}', [], ['0']],
      ['{...{class: false}}', [], ['false']],
      ['{...{class: 0}}', [], ['0']],
      [`{...{class: 'false'}}`, ['false'], []],
      [`{...{class: ['0']}}`, ['0'], []],
      ['{...{class: null}}', [], []],
    ])('accounts for potential scope hashes in %s', (attributes, established, possible) => {
      expect(analyze(attributes, true).intermediate).toEqual(
        createClassEvidence(established, possible, true),
      )
    })
  })

  describe('ordered replacement', () => {
    it.each([
      [`class={false} {...{class: 'card'}}`, ['card'], []],
      [`{...{class: false}} class="card"`, ['card'], []],
      [`class="card" {...{class: false}}`, [], ['false']],
      [`{...{class: 'card'}} class={0}`, [], ['0']],
      [`{...{class: false}} class={'false'}`, ['false'], []],
      [`class={'false'} {...{class: false}}`, [], ['false']],
    ])('preserves the final write in %s', (attributes, established, possible) => {
      expect(analyze(`${attributes} class:active={true}`).intermediate).toEqual(
        createClassEvidence(established, possible, true),
      )
    })
  })

  describe('directive resolution', () => {
    it.each([
      ['{...{class: false}} class:false={true}', ['false'], []],
      ['{...{class: false}} class:false={false}', [], []],
      ['{...{class: false}} class:false={condition}', [], ['false']],
      ['{...{class: 0}} class:0={true}', ['0'], []],
      ['{...{class: 0}} class:0={false}', [], []],
      ['{...{class: 0}} class:0={condition}', [], ['0']],
    ])('resolves normalization alternatives in %s', (attributes, established, possible) => {
      expect(analyze(attributes).final).toEqual(createClassEvidence(established, possible, true))
    })

    it('resolves potential bare class membership through removal', () => {
      expect(analyze('class class:true={false}', true).final).toEqual(
        createClassEvidence([], [], true),
      )
    })
  })

  describe('incomplete membership', () => {
    it('retains independently established directive membership', () => {
      expect(analyze('{...props} class:active={true}').final).toEqual(
        createClassEvidence(['active'], [], false),
      )
    })

    it('preserves known alternatives after an unknown replacement', () => {
      expect(analyze('class={false} {...props} class:active={true}').final).toEqual(
        createClassEvidence(['active'], ['false'], false),
      )
    })

    it('recovers complete intermediate membership after an explicit write', () => {
      expect(analyze('{...props} class={false} class:active={true}').final).toEqual(
        createClassEvidence(['active'], ['false'], true),
      )
    })
  })
})
