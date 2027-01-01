import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeOrderedClassAttributes } from '../src/class-attribute-order.js'
import { applyClassDirectiveEvidence } from '../src/class-directive-evidence.js'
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

  const initial = analyzeOrderedClassAttributes(element, source).evidence

  return applyClassDirectiveEvidence(element, initial)
}

describe('applyClassDirectiveEvidence', () => {
  describe('established truthiness', () => {
    it.each([
      'true',
      '1',
      '-1',
      "'enabled'",
      "'false'",
      '[]',
      '{}',
      '() => false',
      '!false',
      '!0',
      'typeof value',
      '`enabled`',
    ])('enables a class for %s', (expression) => {
      expect(analyze(`class="card" class:active={${expression}}`)).toEqual(
        createClassEvidence(['card', 'active'], [], true),
      )
    })

    it.each(['false', '0', '-0', 'null', "''", 'void value', '!true', '!1', '``'])(
      'removes a class for %s',
      (expression) => {
        expect(analyze(`class="card active" class:active={${expression}}`)).toEqual(
          createClassEvidence(['card'], [], true),
        )
      },
    )
  })

  describe('conditional membership', () => {
    it.each([
      {
        attributes: 'class:active',
        established: [],
        possible: ['active'],
      },
      {
        attributes: 'class="card" class:active',
        established: ['card'],
        possible: ['active'],
      },
      {
        attributes: 'class="card active" class:active={value}',
        established: ['card'],
        possible: ['active'],
      },
      {
        attributes: 'class="card" class:active={condition && value}',
        established: ['card'],
        possible: ['active'],
      },
      {
        attributes: 'class="card" class:active={value} class:label={other}',
        established: ['card'],
        possible: ['active', 'label'],
      },
      {
        attributes: `class={condition ? 'card' : 'active'} class:card={true}`,
        established: ['card'],
        possible: ['active'],
      },
      {
        attributes: `class={condition ? 'card' : 'active'} class:card={false}`,
        established: [],
        possible: ['active'],
      },
    ])('accounts for both outcomes in $attributes', ({ attributes, established, possible }) => {
      expect(analyze(attributes)).toEqual(createClassEvidence(established, possible, true))
    })
  })

  describe('independent attribute ordering', () => {
    it.each([
      {
        attributes: 'class:active={true} class="card"',
        names: ['card', 'active'],
      },
      {
        attributes: 'class="card" class:active={true}',
        names: ['card', 'active'],
      },
      {
        attributes: 'class:card={false} class="card active"',
        names: ['active'],
      },
      {
        attributes: `class:active={true} {...{ class: 'card' }}`,
        names: ['card', 'active'],
      },
      {
        attributes: `class="card" class:card={false} {...{ class: 'card active' }}`,
        names: ['active'],
      },
      {
        attributes: `{...{ class: 'card active' }} class:active={false}`,
        names: ['card'],
      },
      {
        attributes: `class="card" class:active={true} {...{ class: null }}`,
        names: ['active'],
      },
      {
        attributes: 'class="card" class:card={true}',
        names: ['card'],
      },
      {
        attributes: 'class="card card" class:card={false}',
        names: [],
      },
      {
        attributes: 'class="card" class:missing={false}',
        names: ['card'],
      },
    ])('applies directives after ordinary writes in $attributes', ({ attributes, names }) => {
      expect(analyze(attributes)).toEqual(createClassEvidence(names, [], true))
    })
  })

  describe('incomplete base membership', () => {
    it.each([
      {
        attributes: 'class={value} class:active={true}',
        established: ['active'],
        possible: [],
      },
      {
        attributes: 'class={value} class:active={false}',
        established: [],
        possible: [],
      },
      {
        attributes: 'class={value} class:active={condition}',
        established: [],
        possible: ['active'],
      },
      {
        attributes: 'class="card" {...props} class:active={true}',
        established: ['active'],
        possible: ['card'],
      },
      {
        attributes: 'class="card" {...props} class:card={false}',
        established: [],
        possible: [],
      },
      {
        attributes: 'class="card {value}" class:active={true}',
        established: ['card', 'active'],
        possible: [],
      },
    ])('preserves incomplete evidence in $attributes', ({ attributes, established, possible }) => {
      expect(analyze(attributes)).toEqual(createClassEvidence(established, possible, false))
    })
  })

  describe('directive names', () => {
    it.each(['foo-bar', 'foo.bar', 'foo_bar', 'Active', 'active', '123'])(
      'preserves the literal directive name %s',
      (name) => {
        expect(analyze(`class:${name}={true}`)).toEqual(createClassEvidence([name], [], true))
      },
    )

    it('preserves case-sensitive membership', () => {
      expect(analyze('class="Active active" class:active={false}')).toEqual(
        createClassEvidence(['Active'], [], true),
      )
    })

    it('uses JavaScript object property ordering', () => {
      expect(analyze('class:label={true} class:2={true} class:1={true}')).toEqual(
        createClassEvidence(['1', '2', 'label'], [], true),
      )
    })
  })

  describe('removal-sensitive whitespace', () => {
    it.each(['\v', '\u00a0', '\ufeff'])('preserves uncertainty around %j', (whitespace) => {
      const token = `card${whitespace}active`

      expect(analyze(`class="${token} label" class:active={false}`)).toEqual(
        createClassEvidence(['label'], [token], false),
      )
    })

    it('preserves uncertainty for conditional removal', () => {
      expect(analyze('class="card&nbsp;active label" class:active={value}')).toEqual(
        createClassEvidence(['label'], ['card\u00a0active', 'active'], false),
      )
    })

    it('preserves unrelated non-CSS whitespace tokens', () => {
      expect(analyze('class="card&nbsp;active label" class:label={false}')).toEqual(
        createClassEvidence(['card\u00a0active'], [], true),
      )
    })

    it('does not split unrelated Unicode whitespace', () => {
      expect(analyze('class="card\u2003active" class:active={false}')).toEqual(
        createClassEvidence(['card\u2003active'], [], true),
      )
    })
  })

  describe('elements without directives', () => {
    it('preserves complete membership', () => {
      expect(analyze('class="card active"')).toEqual(
        createClassEvidence(['card', 'active'], [], true),
      )
    })

    it('preserves incomplete membership', () => {
      expect(analyze('class="card {value}"')).toEqual(createClassEvidence(['card'], [], false))
    })
  })
})
