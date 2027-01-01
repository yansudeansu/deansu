import { baseParse, NodeTypes, parserOptions } from '@vue/compiler-dom'
import { describe, expect, it } from 'vitest'
import {
  analyzeClassPropertyEvidence,
  readBindingExpression,
} from '../src/class-property-evidence.js'
import type { ClassStringMode } from '../src/class-string-evidence.js'
import { createVueSource } from '../src/source.js'

function parseProperty(binding: string) {
  const content = `<div ${binding} />`
  const source = createVueSource({
    uri: 'file:///example.vue',
    languageId: 'vue',
    content,
  })

  const root = baseParse(content, parserOptions)
  const element = root.children[0]

  if (!element || element.type !== NodeTypes.ELEMENT) {
    throw new Error('Expected an element')
  }

  const property = element.props[0]

  if (!property) {
    throw new Error('Expected a property')
  }

  return { property, source }
}

function analyze(binding: string, mode: ClassStringMode = 'normalized') {
  const { property, source } = parseProperty(binding)

  return analyzeClassPropertyEvidence(property, source, mode)
}

describe('analyzeClassPropertyEvidence', () => {
  it.each([
    ['class="card active"', ['card', 'active']],
    ['class="card card"', ['card']],
    ['class=""', []],
    ['class', []],
    ['class="c&#97;rd"', ['card']],
    [`:class="'card'"`, ['card']],
    [`:class.camel="'card'"`, ['card']],
    [`:['class']="'card'"`, ['card']],
    [`:class="['card', 'active']"`, ['card', 'active']],
    [`:class="{ card: true, active: false }"`, ['card']],
    [`:class="'c&#97;rd'"`, ['card']],
    [`:class="'c\\u0061rd'"`, ['card']],
    [`:class="false"`, []],
    [`:class="0"`, []],
    [`:class="null"`, []],
  ])('evaluates normalized property %s', (binding, established) => {
    expect(analyze(binding)).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([
    [`:class="false"`, ['false']],
    [`:class="0"`, ['0']],
    [`:class="true"`, []],
    [`:class="null"`, []],
    [`:class="'&#160;card&#160;'"`, ['\u00a0card\u00a0']],
    [`:class="['&#160;card&#160;']"`, ['card']],
    [`:class="{ card: true }"`, ['card']],
    ['class="card active"', ['card', 'active']],
  ])('evaluates preserved property %s', (binding, established) => {
    expect(analyze(binding, 'preserved')).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it.each([':class', ':class.camel', ':class="value"', ':class="getClasses()"'])(
    'preserves uncertainty for %s',
    (binding) => {
      expect(analyze(binding)).toEqual({
        established: [],
        possible: [],
        complete: false,
      })
    },
  )

  it('preserves conditional membership', () => {
    expect(analyze(`:class="selected ? 'active' : 'inactive'"`)).toEqual({
      established: [],
      possible: ['active', 'inactive'],
      complete: true,
    })
  })

  it('preserves independent membership in partially known arrays', () => {
    expect(analyze(`:class="['card', value]"`)).toEqual({
      established: ['card'],
      possible: [],
      complete: false,
    })
  })
})

describe('readBindingExpression', () => {
  it('preserves the original encoded expression location', () => {
    const { property, source } = parseProperty(`:class="'c&#97;rd'"`)

    if (property.type !== NodeTypes.DIRECTIVE) {
      throw new Error('Expected a directive')
    }

    const expression = readBindingExpression(property, source)

    expect(expression?.mapped.value).toBe("'card'")

    const location = expression?.location(1, 5)

    expect(location).toBeDefined()

    if (!expression || !location) {
      throw new Error('Expected an expression location')
    }

    expect(expression.read(location)).toBe('c&#97;rd')
  })

  it('acquires object-wide binding expressions', () => {
    const { property, source } = parseProperty(`v-bind="{ class: 'card' }"`)

    if (property.type !== NodeTypes.DIRECTIVE) {
      throw new Error('Expected a directive')
    }

    expect(readBindingExpression(property, source)?.ast.type).toBe('ObjectExpression')
  })

  it('does not invent an expression for shorthand bindings', () => {
    const { property, source } = parseProperty(':class')

    if (property.type !== NodeTypes.DIRECTIVE) {
      throw new Error('Expected a directive')
    }

    expect(readBindingExpression(property, source)).toBeUndefined()
  })
})
