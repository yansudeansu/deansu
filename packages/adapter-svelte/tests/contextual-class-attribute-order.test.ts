import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import type { ClassAttributeContext } from '../src/class-attribute-kind.js'
import { analyzeOrderedClassAttributes } from '../src/class-attribute-order.js'
import { createSvelteSource } from '../src/source.js'

function analyze(
  attributes: string,
  context: ClassAttributeContext = 'html',
  mayHaveScopeHash = false,
) {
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

  return analyzeOrderedClassAttributes(element, source, mayHaveScopeHash, context)
}

describe('contextual class attribute precedence', () => {
  describe('ordinary HTML attributes', () => {
    it.each([
      { attributes: 'CLASS="card"', names: ['card'] },
      { attributes: 'Class="card active"', names: ['card', 'active'] },
      { attributes: 'cLaSs="card"', names: ['card'] },
      { attributes: 'CLASS', names: [] },
      { attributes: 'CLASS={false}', names: ['false'] },
      { attributes: 'CLASS={0}', names: ['0'] },
      { attributes: 'CLASS={null}', names: [] },
      { attributes: "CLASS={['card', 'active']}", names: ['card,active'] },
      { attributes: "class={['card', 'active']}", names: ['card', 'active'] },
      { attributes: 'className="active"', names: [] },
      { attributes: 'classname="active"', names: [] },
      { attributes: 'class="card" className="active"', names: ['card'] },
      { attributes: 'className={value} class="card"', names: ['card'] },
      { attributes: 'CLASS="card" classname={value}', names: ['card'] },
    ])('resolves $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence(names, [], true),
        competingProperties: 'absent',
      })
    })

    it('retains uncertainty for unsupported object coercion', () => {
      expect(analyze('CLASS={{card: true}}')).toEqual({
        evidence: createClassEvidence([], [], false),
        competingProperties: 'absent',
      })
    })

    it('preserves independent interpolated tokens', () => {
      expect(analyze('CLASS="card {value} active"')).toEqual({
        evidence: createClassEvidence(['card', 'active'], [], false),
        competingProperties: 'absent',
      })
    })
  })

  describe('duplicate ordinary class attributes', () => {
    it.each([
      'CLASS="card" class="active"',
      'class="card" CLASS="active"',
      'Class="card" CLASS="active"',
    ])('retains alternatives for %s', (attributes) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence([], ['card', 'active'], true),
        competingProperties: 'present',
      })
    })

    it('preserves common membership across alternatives', () => {
      expect(analyze('CLASS="card active" class="card label"')).toEqual({
        evidence: createClassEvidence(['card'], ['active', 'label'], true),
        competingProperties: 'present',
      })
    })

    it('retains competing evidence for identical values', () => {
      expect(analyze('CLASS="card" class="card"')).toEqual({
        evidence: createClassEvidence(['card'], [], true),
        competingProperties: 'present',
      })
    })

    it.each(['CLASS="card" class={value}', 'class="card" CLASS={value}'])(
      'preserves incomplete alternatives for %s',
      (attributes) => {
        expect(analyze(attributes)).toEqual({
          evidence: createClassEvidence([], ['card'], false),
          competingProperties: 'present',
        })
      },
    )

    it('accounts for an empty alternative', () => {
      expect(analyze('CLASS class="card"')).toEqual({
        evidence: createClassEvidence([], ['card'], true),
        competingProperties: 'present',
      })
    })

    it('combines more than two ordinary class attributes', () => {
      expect(analyze('CLASS="card" Class="active" class="label"')).toEqual({
        evidence: createClassEvidence([], ['card', 'active', 'label'], true),
        competingProperties: 'present',
      })
    })
  })

  describe('spread interactions', () => {
    it.each([
      'CLASS="active" {...{}} class="card"',
      'class="card" CLASS="active" {...{}}',
      'class="card" className="active" {...{}}',
      'class="card" classname="active" {...{}}',
      'class="card" {...{CLASS: "active"}}',
      'class="card" {...{className: "active"}}',
    ])('retains competing evidence for %s', (attributes) => {
      expect(analyze(attributes)).toEqual({
        evidence: createClassEvidence(['card'], [], true),
        competingProperties: 'present',
      })
    })

    it('preserves exact class replacement through a spread', () => {
      expect(analyze('class="card" {...{class: "active"}}')).toEqual({
        evidence: createClassEvidence(['active'], [], true),
        competingProperties: 'absent',
      })
    })

    it('preserves competing evidence without an exact class', () => {
      expect(analyze('CLASS="card" {...{}}')).toEqual({
        evidence: createClassEvidence([], [], true),
        competingProperties: 'present',
      })
    })
  })

  describe('foreign and unknown contexts', () => {
    const contexts: readonly ClassAttributeContext[] = ['foreign', 'unknown']

    for (const context of contexts) {
      it.each(['CLASS="active"', 'Class="active"', 'className="active"', 'classname="active"'])(
        'retains uncertainty for %s in ' + context,
        (attribute) => {
          expect(analyze('class="card" ' + attribute, context)).toEqual({
            evidence: createClassEvidence(['card'], [], true),
            competingProperties: 'present',
          })
        },
      )

      it('preserves exact class membership in ' + context, () => {
        expect(analyze('class="card" id="example"', context)).toEqual({
          evidence: createClassEvidence(['card'], [], true),
          competingProperties: 'absent',
        })
      })
    }
  })

  describe('potential scope hashes', () => {
    it('retains bare uppercase class uncertainty', () => {
      expect(analyze('CLASS', 'html', true)).toEqual({
        evidence: createClassEvidence([], ['true'], true),
        competingProperties: 'absent',
      })
    })

    it('preserves authored static class membership', () => {
      expect(analyze('CLASS="card"', 'html', true)).toEqual({
        evidence: createClassEvidence(['card'], [], true),
        competingProperties: 'absent',
      })
    })
  })
})
