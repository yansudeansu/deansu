import { baseParse, NodeTypes, parserOptions } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { analyzeElementClassEvidence } from '../src/element-class-evidence.js'
import { createVueSource } from '../src/source.js'

function analyze(attributes: string) {
  const content = `<div ${attributes} />`
  const source = createVueSource({
    uri: 'file:///example.vue',
    languageId: 'vue',
    content,
  })

  const root = baseParse(content, {
    ...parserOptions,
    onError() {
      // Allow parser recovery for duplicate authored properties.
    },
  })
  const element = root.children[0]

  if (!element || element.type !== NodeTypes.ELEMENT) {
    throw new Error('Expected an element')
  }

  return analyzeElementClassEvidence(element, source)
}

describe('analyzeElementClassEvidence', () => {
  it.each([
    ['', []],
    ['id="card"', []],
    ['class="card"', ['card']],
    [`:class="'card'"`, ['card']],
    [`:class="false"`, []],
    [`:class="false" :['title']="value"`, ['false']],
    [`:class="0" :['title']="value"`, ['0']],
    [`v-bind="{ class: false }"`, ['false']],
    [`v-bind="{ class: 0 }"`, ['0']],
    [`v-bind="{ class: false }" id="card"`, []],
    [`:class="false" v-bind="{ id: 'card' }"`, []],
    [`:class="0" v-bind="{ id: 'card' }"`, []],
    [`class="base" v-bind="{ class: 'active' }"`, ['base', 'active']],
    [`v-bind="{ class: 'active' }" class="base"`, ['active', 'base']],
    [`class="base" v-bind="{ class: null }"`, ['base']],
    [`class="base" v-bind="{ class: false }"`, ['base']],
    [`class="base" v-bind="{ class: ['active', false] }"`, ['base', 'active']],
    [`class="base" v-bind="{ class: { active: true } }"`, ['base', 'active']],
    [`v-bind="{ class: 'base' }" v-bind="{ class: 'active' }"`, ['base', 'active']],
    [`v-bind="{ class: false }" v-bind="{ class: false }"`, []],
    [`v-bind="{ class: 0 }" v-bind="{ class: 0 }"`, []],
    [`class="base" v-on="listeners" :class="'active'"`, ['base', 'active']],
    [`class="base" @[event]="handler" :class="'active'"`, ['base', 'active']],
    [`v-on="listeners"`, []],
    [`@[event]="handler"`, []],
    [`v-bind="{ class: '&#160;card&#160;' }"`, ['\u00a0card\u00a0']],
    [`v-bind="{ class: '&#160;card&#160;' }" id="card"`, ['card']],
    [`v-bind="{ class: '&#160;card&#160;' }" v-bind="{ class: '&#160;card&#160;' }"`, ['card']],
    [`class="base" :['class']="'active'"`, ['active']],
    [`:['class']="'active'" class="base"`, ['base']],
    [`class="base" v-bind="{ id: 'card' }" :class="'active'"`, ['base', 'active']],
  ])('evaluates established membership in %s', (attributes, established) => {
    expect(analyze(attributes)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it('retains independently established ordinary class contributions', () => {
    expect(analyze(`class="base" v-bind="{ class: value }"`)).toEqual({
      established: ['base'],
      possible: [],
      complete: false,
    })
  })

  it('combines conditional membership across groups', () => {
    expect(analyze(`class="base" v-bind="{ class: selected ? 'active' : 'inactive' }"`)).toEqual({
      established: ['base'],
      possible: ['active', 'inactive'],
      complete: true,
    })
  })

  it.each([
    `class="base" v-bind="attrs"`,
    `v-bind="attrs" class="base"`,
    `class="base" v-bind="{ className: 'active' }"`,
    `class="base" :class.attr="'active'"`,
    `class="base" :class.prop="'active'"`,
    `class="base" :className="'active'"`,
    `class="base" :['className']="'active'"`,
  ])('invalidates final membership when competing properties may exist in %s', (attributes) => {
    expect(analyze(attributes)).toEqual({
      established: [],
      possible: ['base'],
      complete: false,
    })
  })

  it('retains known candidates across unresolved binding groups', () => {
    expect(analyze(`class="base" v-bind="attrs" :class="'active'"`)).toEqual({
      established: [],
      possible: ['base', 'active'],
      complete: false,
    })
  })

  it('retains candidates from unresolved computed names', () => {
    expect(analyze(`class="base" :[name]="'active'"`)).toEqual({
      established: [],
      possible: ['base', 'active'],
      complete: false,
    })
  })
})
