import { baseParse, NodeTypes, parserOptions } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { analyzeClassPropertyGroupEvidence } from '../src/class-property-group-evidence.js'
import type { ClassStringMode } from '../src/class-string-evidence.js'
import { createVueSource } from '../src/source.js'

function analyze(attributes: string, mode: ClassStringMode = 'normalized') {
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

  return analyzeClassPropertyGroupEvidence(element.props, source, mode)
}

describe('analyzeClassPropertyGroupEvidence', () => {
  it.each([
    ['', []],
    ['id="example"', []],
    ['class="card"', ['card']],
    [`:class="'card'"`, ['card']],
    [`class="card" :class="'active'"`, ['card', 'active']],
    [`:class="'active'" class="card"`, ['active', 'card']],
    [`class="card" :class="false"`, ['card']],
    [`class="card" :class.camel="'active'"`, ['card', 'active']],
    [`class="card" :title="value"`, ['card']],
    [`class="card" :['title']="value"`, ['card']],
    [`class="card" :['class']="'active'"`, ['active']],
    [`:['class']="'active'" class="card"`, ['card']],
    [`class="card" :['class']="null"`, []],
    [`class="card" :['class']="'other'" :class="'active'"`, ['other']],
    [`:class="false" :class="0"`, []],
  ])('evaluates ordinary writes in %s', (attributes, established) => {
    expect(analyze(attributes)).toEqual({
      evidence: {
        established,
        possible: [],
        complete: true,
      },
      competingProperties: false,
    })
  })

  it.each([
    [`:class="false" :['title']="value"`, ['false']],
    [`:class="0" :['title']="value"`, ['0']],
    [`class="card" :['class']="false"`, ['false']],
    [`:['class']="false" class="card"`, ['card']],
    [`:class="false" :class="0" :['title']="value"`, []],
    [`class="card" :class="false" :['title']="value"`, ['card']],
    [`:['class']="'&#160;card&#160;'"`, ['\u00a0card\u00a0']],
  ])('evaluates preserved writes in %s', (attributes, established) => {
    expect(analyze(attributes, 'preserved')).toEqual({
      evidence: {
        established,
        possible: [],
        complete: true,
      },
      competingProperties: false,
    })
  })

  it('preserves independent membership in a consolidated class property', () => {
    expect(analyze('class="card" :class="value"')).toEqual({
      evidence: {
        established: ['card'],
        possible: [],
        complete: false,
      },
      competingProperties: false,
    })
  })

  it('preserves candidates from unresolved computed writes', () => {
    expect(analyze(`class="card" :[name]="'active'"`)).toEqual({
      evidence: {
        established: [],
        possible: ['card', 'active'],
        complete: false,
      },
      competingProperties: true,
    })
  })

  it('retains the ordinary class value after a later replacement', () => {
    expect(analyze(`:[name]="'active'" class="card"`)).toEqual({
      evidence: {
        established: ['card'],
        possible: [],
        complete: true,
      },
      competingProperties: true,
    })
  })

  it.each([
    `class="card" :className="'active'"`,
    `class="card" :class.attr="'active'"`,
    `class="card" :class.prop="'active'"`,
    `class="card" :class.prop.attr="'active'"`,
    `class="card" :['className']="'active'"`,
    `class="card" CLASS="active"`,
  ])('records competing properties separately in %s', (attributes) => {
    expect(analyze(attributes)).toEqual({
      evidence: {
        established: ['card'],
        possible: [],
        complete: true,
      },
      competingProperties: true,
    })
  })
})
