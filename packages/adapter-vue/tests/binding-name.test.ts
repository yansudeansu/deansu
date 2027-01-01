import { baseParse, NodeTypes, parserOptions } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import { resolveBindingName } from '../src/binding-name.js'

function resolve(binding: string) {
  const root = baseParse(`<div ${binding} />`, parserOptions)
  const element = root.children[0]

  if (!element || element.type !== NodeTypes.ELEMENT) {
    throw new Error('Expected an element')
  }

  const directive = element.props[0]

  if (!directive || directive.type !== NodeTypes.DIRECTIVE) {
    throw new Error('Expected a directive')
  }

  return resolveBindingName(directive)
}

describe('resolveBindingName', () => {
  it.each([
    [':class="value"', 'class'],
    [':class.camel="value"', 'class'],
    [':class-name.camel="value"', 'className'],
    [':class.prop="value"', '.class'],
    [':class.attr="value"', '^class'],
    [':class-name.camel.prop="value"', '.className'],
    [':class-name.prop.camel="value"', '.className'],
    [':class.prop.attr="value"', '^.class'],
    [':class.attr.prop="value"', '^.class'],
    [':class.unknown="value"', 'class'],
    [':title.attr="value"', '^title'],
    [':title.prop="value"', '.title'],
    [':data-state.camel="value"', 'dataState'],
    [':class', 'class'],
    [':class.camel', 'class'],
    [':class-name.camel', 'className'],
  ])('resolves static binding %s', (binding, name) => {
    expect(resolve(binding)).toEqual({ name, computed: false })
  })

  it.each([
    [`:['class']="value"`, 'class'],
    [`:['cl'+'ass']="value"`, 'class'],
    [`:['class-name'].camel="value"`, 'className'],
    [`:['class'].prop="value"`, '.class'],
    [`:['class'].attr="value"`, '^class'],
    [`:['class'].prop.attr="value"`, '^.class'],
    [`:['title']="value"`, 'title'],
    [`:['']="value"`, ''],
    [`:[null]="value"`, ''],
    [`:[false]="value"`, ''],
    [`:[0]="value"`, ''],
    [`:['cl&#97;ss']="value"`, 'cl&#97;ss'],
    [':[`class`]="value"', 'class'],
    [':[`cl${"ass"}`]="value"', 'class'],
  ])('resolves computed binding %s', (binding, name) => {
    expect(resolve(binding)).toEqual({ name, computed: true })
  })

  it.each([
    ':[name]="value"',
    ':[name].camel.prop="value"',
    ':[name].attr.prop="value"',
    ':[123]="value"',
    ':[getName()]="value"',
    ':[prefix+suffix]="value"',
    'v-bind="attributes"',
  ])('preserves uncertainty for %s', (binding) => {
    expect(resolve(binding)).toEqual({
      name: undefined,
      computed: true,
    })
  })
})
