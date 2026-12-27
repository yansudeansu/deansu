import {
  EmptyExpr,
  Lexer,
  Parser,
  type AST,
  type Interpolation,
  type ParseError,
  type ParseSourceSpan,
} from '@angular/compiler'
import { createAttributeValueFragment } from './attribute-value-fragment.js'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'

export type AngularInterpolationFragment =
  | {
      readonly kind: 'static'
      readonly start: number
      readonly end: number
      readonly source: AngularAttributeValueSource
    }
  | {
      readonly kind: 'expression'
      readonly start: number
      readonly end: number
      readonly source: AngularAttributeValueSource
      readonly expression: AST
    }

export function extractInterpolationFragments(
  interpolation: Interpolation,
  source: AngularAttributeValueSource,
  sourceSpan: ParseSourceSpan,
): readonly AngularInterpolationFragment[] | undefined {
  const parser = new Parser(new Lexer())
  const errors: ParseError[] = []
  const split = parser.splitInterpolation(source.value, sourceSpan, errors, null)

  if (
    split == null ||
    errors.length > 0 ||
    split.expressions.length === 0 ||
    split.strings.length !== split.expressions.length + 1 ||
    split.strings.length !== interpolation.strings.length ||
    split.expressions.length !== interpolation.expressions.length
  ) {
    return undefined
  }

  const fragments: AngularInterpolationFragment[] = []
  let offset = 0

  for (const [index, piece] of split.strings.entries()) {
    if (piece.start !== offset || piece.text !== interpolation.strings[index]) {
      return undefined
    }

    const staticSource = createAttributeValueFragment(source, piece.start, piece.end)

    if (staticSource === undefined || staticSource.value !== piece.text) {
      return undefined
    }

    fragments.push({
      kind: 'static',
      start: piece.start,
      end: piece.end,
      source: staticSource,
    })

    offset = piece.end

    if (index === split.expressions.length) {
      break
    }

    const expressionPiece = split.expressions[index]

    if (expressionPiece === undefined || expressionPiece.start !== offset) {
      return undefined
    }

    const fullSource = createAttributeValueFragment(
      source,
      expressionPiece.start,
      expressionPiece.end,
    )

    if (fullSource === undefined || fullSource.value !== '{{' + expressionPiece.text + '}}') {
      return undefined
    }

    const expressionSource = createAttributeValueFragment(
      source,
      expressionPiece.start + 2,
      expressionPiece.end - 2,
    )

    if (expressionSource === undefined) {
      return undefined
    }

    const parsed = new Parser(new Lexer()).parseBinding(expressionSource.value, sourceSpan, 0)

    if (
      parsed.errors.length > 0 ||
      parsed.source !== expressionSource.value ||
      parsed.ast instanceof EmptyExpr
    ) {
      return undefined
    }

    fragments.push({
      kind: 'expression',
      start: expressionPiece.start,
      end: expressionPiece.end,
      source: expressionSource,
      expression: parsed.ast,
    })

    offset = expressionPiece.end
  }

  if (offset !== source.value.length) {
    return undefined
  }

  return fragments
}
