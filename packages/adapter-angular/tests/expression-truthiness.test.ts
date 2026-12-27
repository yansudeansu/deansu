import {
  ASTWithSource,
  TmplAstRecursiveVisitor,
  parseTemplate,
  tmplAstVisitAll,
  type TmplAstBoundAttribute,
} from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { classifyExpressionTruthiness } from '../src/expression-truthiness.js'

class BindingCollector extends TmplAstRecursiveVisitor {
  readonly attributes: TmplAstBoundAttribute[] = []

  override visitBoundAttribute(attribute: TmplAstBoundAttribute): void {
    this.attributes.push(attribute)
  }
}

function parseExpression(expression: string) {
  const parsed = parseTemplate(
    `<div [class.active]="${expression}"></div>`,
    'file:///card.component.html',
    {
      preserveWhitespaces: true,
      alwaysAttemptHtmlToR3AstConversion: true,
    },
  )

  expect(parsed.errors ?? []).toEqual([])

  const bindings = new BindingCollector()

  tmplAstVisitAll(bindings, parsed.nodes)

  expect(bindings.attributes).toHaveLength(1)

  const wrapped = bindings.attributes[0]?.value

  if (!(wrapped instanceof ASTWithSource)) {
    throw new Error('Expected Angular expression source')
  }

  expect(wrapped.errors).toEqual([])

  return wrapped.ast
}

describe('classifyExpressionTruthiness', () => {
  describe('truthy primitive literals', () => {
    it.each([
      'true',
      '1',
      '42',
      '0.5',
      '1e3',
      "'active'",
      "'false'",
      "'0'",
      "'null'",
      "'undefined'",
      "' '",
      "'🎨'",
      String.raw`'\n'`,
    ])('classifies %j as truthy', (expression) => {
      expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('truthy')
    })
  })

  describe('falsy primitive literals', () => {
    it.each(['false', '0', '0.0', '0e3', "''", 'null', 'undefined'])(
      'classifies %j as falsy',
      (expression) => {
        expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('falsy')
      },
    )
  })

  describe('parenthesized expressions', () => {
    it.each(['(true)', '((true))', '(((1)))', "(('active'))", ' ( true ) '])(
      'preserves truthy classification for %j',
      (expression) => {
        expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('truthy')
      },
    )

    it.each(['(false)', '((false))', '(((0)))', "((''))", '(null)', '(undefined)'])(
      'preserves falsy classification for %j',
      (expression) => {
        expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('falsy')
      },
    )

    it.each(['(enabled)', '((enabled))', '(isActive())', '(!true)'])(
      'preserves uncertainty for %j',
      (expression) => {
        expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('unknown')
      },
    )
  })

  describe('unsupported expression evaluation', () => {
    it.each([
      'enabled',
      'isActive()',
      'state.active',
      'count > 0',
      'enabled && ready',
      'enabled || ready',
      'enabled ?? false',
      'enabled ? true : false',
      'true === true',
      '1 + 1',
      '!true',
      '!false',
      '-1',
      '-0',
      '+1',
      '[]',
      "['active']",
      '{}',
      '{ active: true }',
      'value | async',
      '$any(enabled)',
      '',
      ' ',
      '\t',
    ])('preserves uncertainty for %j', (expression) => {
      expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('unknown')
    })
  })

  describe('expression depth boundary', () => {
    it.each([63, 64])('classifies a literal inside %i parentheses', (depth) => {
      const expression = '('.repeat(depth) + 'true' + ')'.repeat(depth)

      expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('truthy')
    })

    it('preserves falsy classification at the depth limit', () => {
      const expression = '('.repeat(64) + 'false' + ')'.repeat(64)

      expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('falsy')
    })

    it.each([65, 80])('preserves uncertainty beyond the depth limit at %i', (depth) => {
      const expression = '('.repeat(depth) + 'true' + ')'.repeat(depth)

      expect(classifyExpressionTruthiness(parseExpression(expression))).toBe('unknown')
    })
  })
})
