import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeOrderedClassAttributes } from '../src/class-attribute-order.js'
import { createSvelteSource } from '../src/source.js'

function analyze(attributes: string) {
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

  return analyzeOrderedClassAttributes(element, source)
}

describe('analyzeOrderedClassAttributes', () => {
  describe('established attribute order', () => {
    it.each([
      { attributes: '', names: [] },
      { attributes: 'id="example"', names: [] },
      { attributes: 'class', names: [] },
      {
        attributes: `class {...{ id: 'example' }}`,
        names: ['true'],
      },
      {
        attributes: `{...{ id: 'example' }} class`,
        names: ['true'],
      },
      {
        attributes: `class {...{ class: 'card' }}`,
        names: ['card'],
      },
      {
        attributes: `{...{ class: 'card' }} class`,
        names: ['true'],
      },
      {
        attributes: `class {...{ class: null }}`,
        names: [],
      },
      { attributes: 'class="card"', names: ['card'] },
      {
        attributes: `class="card" {...{ id: 'example' }}`,
        names: ['card'],
      },
      {
        attributes: `class="card" {...{ class: 'active' }}`,
        names: ['active'],
      },
      {
        attributes: `{...{ class: 'active' }} class="card"`,
        names: ['card'],
      },
      {
        attributes: `class="card" {...{ class: null }}`,
        names: [],
      },
      {
        attributes: `class="card" {...{ class: '' }}`,
        names: [],
      },
      {
        attributes: `{...{ class: 'card' }} class=""`,
        names: [],
      },
      {
        attributes: `class="card" {...{ class: ['active', 'label'] }}`,
        names: ['active', 'label'],
      },
      {
        attributes: `{...{ class: 'card' }} {...{ class: 'active' }}`,
        names: ['active'],
      },
      {
        attributes: `{...{ class: 'card' }} {...{ id: 'example' }}`,
        names: ['card'],
      },
      {
        attributes: `class="card" {...{ ...{ class: 'active' } }}`,
        names: ['active'],
      },
      {
        attributes: `class="card" {...{ ['class']: 'active' }}`,
        names: ['active'],
      },
      {
        attributes: `class="card-{'active'}" {...{ id: 'example' }}`,
        names: ['card-active'],
      },
    ])('resolves $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'absent',
      })
    })
  })

  describe('uncertain replacements', () => {
    it('preserves bare class membership as possible after an unknown spread', () => {
      expect(analyze('class {...props}')).toEqual({
        evidence: createClassEvidence([], ['true'], false),
        competingProperties: 'unknown',
      })
    })

    it('restores bare class membership after an unknown spread', () => {
      expect(analyze('{...props} class')).toEqual({
        evidence: createClassEvidence(['true'], [], true),
        competingProperties: 'unknown',
      })
    })

    it.each([
      {
        attributes: 'class="card" {...props}',
        possible: ['card'],
      },
      {
        attributes: '{...props}',
        possible: [],
      },
      {
        attributes: `class="card" {...{ class: 'active', ...props }}`,
        possible: ['active'],
      },
      {
        attributes: `class="card" {...{ ...props }}`,
        possible: ['card'],
      },
      {
        attributes: `class="card" {...{ [key]: 'active' }}`,
        possible: ['card'],
      },
      {
        attributes: `class="card" {...props} {...{ id: 'example' }}`,
        possible: ['card'],
      },
      {
        attributes: `class="card" {...props} {...other}`,
        possible: ['card'],
      },
    ])('preserves uncertainty in $attributes', ({ attributes, possible }) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence([], possible, false),
        competingProperties: 'unknown',
      })
    })

    it('replaces earlier membership with an unresolved exact class', () => {
      expect(analyze('class="card" {...{ class: value }}')).toEqual({
        evidence: createClassEvidence([], [], false),
        competingProperties: 'absent',
      })
    })

    it('preserves alternative membership through unrelated spreads', () => {
      expect(analyze(`class={condition ? 'card' : 'active'} {...{ id: 'example' }}`)).toEqual({
        evidence: createClassEvidence([], ['card', 'active'], true),
        competingProperties: 'absent',
      })
    })
  })

  describe('recovery after uncertain writes', () => {
    it.each([
      {
        attributes: '{...props} class="card"',
        names: ['card'],
      },
      {
        attributes: `class="card" {...props} {...{ class: 'active' }}`,
        names: ['active'],
      },
      {
        attributes: `{...{ class: 'card', ...props }} class="active"`,
        names: ['active'],
      },
      {
        attributes: `{...{ ...props, class: 'card' }}`,
        names: ['card'],
      },
      {
        attributes: `{...props} class="card-{'active'}"`,
        names: ['card-active'],
      },
      {
        attributes: '{...props} class=""',
        names: [],
      },
      {
        attributes: '{...props} {...{ class: null }}',
        names: [],
      },
    ])('recovers exact class membership in $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'unknown',
      })
    })
  })

  describe('competing properties', () => {
    it.each([
      {
        attributes: 'className="active"',
        names: [],
      },
      {
        attributes: 'CLASS="active"',
        names: [],
      },
      {
        attributes: 'class="card" className="active"',
        names: ['card'],
      },
      {
        attributes: 'className="active" class="card"',
        names: ['card'],
      },
      {
        attributes: `class="card" {...{ className: 'active' }}`,
        names: ['card'],
      },
      {
        attributes: `{...{ CLASS: 'active' }} class="card"`,
        names: ['card'],
      },
      {
        attributes: `{...{ className: 'active' }} {...{ class: 'card' }}`,
        names: ['card'],
      },
      {
        attributes: `{...props} {...{ className: 'active' }} class="card"`,
        names: ['card'],
      },
    ])('tracks competing writes in $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'present',
      })
    })

    it('retains established competing property presence after unknown spreads', () => {
      expect(analyze('className="active" class="card" {...props}')).toEqual({
        evidence: createClassEvidence([], ['card'], false),
        competingProperties: 'present',
      })
    })
  })

  describe('independent class directives', () => {
    it.each([
      {
        attributes: 'class:active={true}',
        names: [],
      },
      {
        attributes: 'class="card" class:active={true}',
        names: ['card'],
      },
      {
        attributes: 'class="card" class:card={false}',
        names: ['card'],
      },
      {
        attributes: `class:active={true} {...{ class: 'card' }}`,
        names: ['card'],
      },
      {
        attributes: `class="card" class:active={true} {...{ class: 'label' }}`,
        names: ['label'],
      },
    ])('leaves directive application to the next stage in $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'absent',
      })
    })
  })
})
