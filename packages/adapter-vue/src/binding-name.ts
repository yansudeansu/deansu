import { parseExpression } from '@babel/parser'
import { NodeTypes } from '@vue/compiler-dom'
import type { DirectiveNode } from '@vue/compiler-dom'
import { resolveClassStringValue } from './class-string-value.js'
import { evaluateExpressionTruthiness } from './expression-truthiness.js'

export interface BindingName {
  readonly name: string | undefined
  readonly computed: boolean
}

export function resolveBindingName(directive: DirectiveNode): BindingName {
  const argument = directive.arg

  if (!argument || argument.type !== NodeTypes.SIMPLE_EXPRESSION) {
    return { name: undefined, computed: true }
  }

  let name: string | undefined

  if (argument.isStatic) {
    name = argument.content
  } else {
    try {
      const expression = parseExpression(argument.content, {
        plugins: ['typescript'],
        attachComment: false,
        createParenthesizedExpressions: true,
      })

      name = resolveClassStringValue(expression)

      if (name === undefined && evaluateExpressionTruthiness(expression) === 'falsy') {
        name = ''
      }
    } catch {
      return { name: undefined, computed: true }
    }
  }

  if (name !== undefined) {
    const modifiers = directive.modifiers.map(({ content }) => content)

    if (modifiers.includes('camel')) {
      name = name.replace(/-(\w)/g, (_, character: string) => character.toUpperCase())
    }

    if (modifiers.includes('prop')) {
      name = `.${name}`
    }

    if (modifiers.includes('attr')) {
      name = `^${name}`
    }
  }

  return { name, computed: !argument.isStatic }
}
