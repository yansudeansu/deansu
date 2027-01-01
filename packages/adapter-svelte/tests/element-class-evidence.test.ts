import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import type { ClassAttributeContext } from '../src/class-attribute-kind.js'
import { analyzeElementClassEvidence } from '../src/element-class-evidence.js'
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

  return analyzeElementClassEvidence(element, source, mayHaveScopeHash, context)
}

describe('combined element class evidence', () => {
  describe('established membership', () => {
    it.each([
      { attributes: 'id="example"', names: [] },
      { attributes: 'class="card"', names: ['card'] },
      { attributes: 'CLASS="card"', names: ['card'] },
      { attributes: 'class="card" className="active"', names: ['card'] },
      { attributes: 'class="card" class:active={true}', names: ['card', 'active'] },
      { attributes: 'CLASS="card" class:active={true}', names: ['card', 'active'] },
      { attributes: 'class="card" class:card={false}', names: [] },
      { attributes: 'CLASS="card" class:card={false}', names: [] },
      { attributes: 'class:active={true}', names: ['active'] },
      { attributes: 'class:active={false}', names: [] },
      { attributes: 'class="card" {...{class: "active"}}', names: ['active'] },
      { attributes: 'class="card" {...{id: "example"}}', names: ['card'] },
    ])('establishes membership for $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('duplicate class attributes', () => {
    it.each([
      {
        attributes: 'class="card" CLASS="active"',
        possible: ['card', 'active'],
      },
      {
        attributes: 'CLASS="card" class="active"',
        possible: ['card', 'active'],
      },
      {
        attributes: 'CLASS="card" class="card"',
        possible: ['card'],
      },
      {
        attributes: 'CLASS="card active" class="card label"',
        possible: ['card', 'active', 'label'],
      },
      {
        attributes: 'class="card" CLASS="active" class:label={true}',
        possible: ['card', 'active', 'label'],
      },
      {
        attributes: 'class="card" CLASS="active" class:card={false}',
        possible: ['card', 'active'],
      },
      {
        attributes: 'CLASS="card" class="active" class:active={false}',
        possible: ['card', 'active'],
      },
      {
        attributes: 'class="card" CLASS={value}',
        possible: ['card'],
      },
    ])('retains uncertainty for $attributes', ({ attributes, possible }) => {
      expect(analyze(attributes)).toEqual(createClassEvidence([], possible, false))
    })
  })

  describe('competing spread properties', () => {
    it.each([
      {
        attributes: 'class="card" {...{CLASS: "active"}}',
        possible: ['card'],
      },
      {
        attributes: 'class="card" {...{className: "active"}}',
        possible: ['card'],
      },
      {
        attributes: 'class="card" {...props}',
        possible: ['card'],
      },
      {
        attributes: '{...props} class="card"',
        possible: ['card'],
      },
      {
        attributes: 'class="card" {...props} class:active={true}',
        possible: ['card', 'active'],
      },
      {
        attributes: 'class="card" {...props} class:card={false}',
        possible: ['card'],
      },
      {
        attributes: '{...props} class:active={true}',
        possible: ['active'],
      },
      {
        attributes: 'CLASS="card" {...{}} class:active={true}',
        possible: ['active'],
      },
    ])('retains uncertainty for $attributes', ({ attributes, possible }) => {
      expect(analyze(attributes)).toEqual(createClassEvidence([], possible, false))
    })
  })

  describe('ordinary incomplete evidence', () => {
    it('allows a directive to establish independent membership', () => {
      expect(analyze('class={value} class:active={true}')).toEqual(
        createClassEvidence(['active'], [], false),
      )
    })

    it('preserves conditional directive membership', () => {
      expect(analyze('class="card" class:active={condition}')).toEqual(
        createClassEvidence(['card'], ['active'], true),
      )
    })

    it('preserves conditional ordinary membership', () => {
      expect(analyze("class={condition ? 'card' : 'active'}")).toEqual(
        createClassEvidence([], ['card', 'active'], true),
      )
    })

    it('preserves independent interpolation membership', () => {
      expect(analyze('class="card {value}" class:active={true}')).toEqual(
        createClassEvidence(['card', 'active'], [], false),
      )
    })
  })

  describe('foreign and unknown contexts', () => {
    const contexts: readonly ClassAttributeContext[] = ['foreign', 'unknown']

    for (const context of contexts) {
      it('preserves exact class membership in ' + context, () => {
        expect(analyze('class="card"', context)).toEqual(createClassEvidence(['card'], [], true))
      })

      it('downgrades competing attributes in ' + context, () => {
        expect(analyze('class="card" CLASS="active"', context)).toEqual(
          createClassEvidence([], ['card'], false),
        )
      })

      it('downgrades directive membership in ' + context, () => {
        expect(analyze('CLASS="card" class:active={true}', context)).toEqual(
          createClassEvidence([], ['active'], false),
        )
      })
    }
  })

  describe('potential scope hashes', () => {
    it('preserves authored static membership', () => {
      expect(analyze('class="card"', 'html', true)).toEqual(createClassEvidence(['card'], [], true))
    })

    it('preserves bare class uncertainty', () => {
      expect(analyze('class', 'html', true)).toEqual(createClassEvidence([], ['true'], true))
    })

    it('preserves spread primitive uncertainty', () => {
      expect(analyze('{...{class: false}}', 'html', true)).toEqual(
        createClassEvidence([], ['false'], true),
      )
    })
  })
})
