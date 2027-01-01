import { createClassEvidence } from '@deansu/adapter-utils'
import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { analyzeElementClassEvidence } from '../src/element-class-evidence.js'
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

  return analyzeElementClassEvidence(element, source, false, 'html')
}

describe('special class directive property names', () => {
  describe('primitive prototype writes', () => {
    it.each([
      'true',
      'false',
      'null',
      '0',
      '42',
      '42n',
      "'active'",
      "''",
      '`active`',
      "'card' + 'active'",
      '1 + 2',
      '!value',
      'void value',
      'typeof value',
      '-42',
    ])('ignores a prototype write with %s', (expression) => {
      expect(analyze(`class:__proto__={${expression}}`)).toEqual(createClassEvidence([], [], true))
    })

    it('preserves existing membership for a truthy primitive', () => {
      expect(analyze('class="card" class:__proto__={true}')).toEqual(
        createClassEvidence(['card'], [], true),
      )
    })

    it('does not remove an authored prototype class token', () => {
      expect(analyze('class="__proto__" class:__proto__={false}')).toEqual(
        createClassEvidence(['__proto__'], [], true),
      )
    })

    it('preserves ordinary directive membership', () => {
      expect(analyze('class:__proto__={null} class:active={true}')).toEqual(
        createClassEvidence(['active'], [], true),
      )
    })
  })

  describe('uncertain prototype writes', () => {
    it.each([
      'value',
      'undefined',
      '{}',
      '{active: true}',
      '[]',
      "['active']",
      '/active/',
      '() => true',
      'getValue()',
      'condition ? true : {}',
      'condition && {}',
    ])('retains uncertainty for %s', (expression) => {
      expect(analyze(`class:__proto__={${expression}}`)).toEqual(createClassEvidence([], [], false))
    })

    it('downgrades existing membership', () => {
      expect(analyze('class="card" class:__proto__={value}')).toEqual(
        createClassEvidence([], ['card'], false),
      )
    })

    it('downgrades subsequent ordinary directives', () => {
      expect(analyze('class:__proto__={value} class:active={true}')).toEqual(
        createClassEvidence([], ['active'], false),
      )
    })

    it('downgrades preceding ordinary directives', () => {
      expect(analyze('class:active={true} class:__proto__={value}')).toEqual(
        createClassEvidence([], ['active'], false),
      )
    })

    it('preserves possible conditional membership', () => {
      expect(analyze('class:active={condition} class:__proto__={value}')).toEqual(
        createClassEvidence([], ['active'], false),
      )
    })
  })

  describe('ordinary own property names', () => {
    it.each([
      'constructor',
      'toString',
      'valueOf',
      'hasOwnProperty',
      'isPrototypeOf',
      'propertyIsEnumerable',
      'toLocaleString',
    ])('handles %s as an ordinary directive', (name) => {
      expect(analyze(`class:${name}={true}`)).toEqual(createClassEvidence([name], [], true))

      expect(analyze(`class="${name}" class:${name}={false}`)).toEqual(
        createClassEvidence([], [], true),
      )

      expect(analyze(`class:${name}={condition}`)).toEqual(createClassEvidence([], [name], true))
    })
  })
})
