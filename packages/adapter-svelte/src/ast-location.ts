import type { AST } from 'svelte/compiler'

interface AstRange {
  readonly start: number
  readonly end: number
}

export function readAstRange(node: unknown): AstRange | undefined {
  if (typeof node !== 'object' || node === null || !('start' in node) || !('end' in node)) {
    return undefined
  }

  const { start, end } = node

  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end < start
  ) {
    return undefined
  }

  return { start, end }
}

export function readAttributeNameRange(attribute: AST.Attribute): AstRange {
  const value = attribute.value

  if (
    value !== true &&
    !Array.isArray(value) &&
    value.expression.type === 'Identifier' &&
    value.expression.name === attribute.name
  ) {
    const range = readAstRange(value.expression)

    if (range && range.start === value.start && range.end === value.end) {
      return range
    }
  }

  return {
    start: attribute.start,
    end: attribute.start + attribute.name.length,
  }
}
