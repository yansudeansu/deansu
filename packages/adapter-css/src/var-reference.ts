import { ident, tokenize, tokenTypes } from 'css-tree'

interface OffsetRange {
  readonly start: number
  readonly end: number
}

interface ValueToken extends OffsetRange {
  readonly type: number
}

interface TokenFrame {
  readonly token: ValueToken
  readonly index: number
  readonly closingType: number
}

export interface VarReference {
  readonly name: string
  readonly nameRange: OffsetRange
  readonly functionRange: OffsetRange
  readonly fallbackRange?: OffsetRange
}

function getClosingType(type: number): number | undefined {
  switch (type) {
    case tokenTypes.Function:
    case tokenTypes.LeftParenthesis:
      return tokenTypes.RightParenthesis

    case tokenTypes.LeftSquareBracket:
      return tokenTypes.RightSquareBracket

    case tokenTypes.LeftCurlyBracket:
      return tokenTypes.RightCurlyBracket

    default:
      return undefined
  }
}

function tokenizeValue(value: string): readonly ValueToken[] {
  const tokens: ValueToken[] = []

  tokenize(value, (type, start, end) => {
    if (type !== tokenTypes.WhiteSpace && type !== tokenTypes.Comment) {
      tokens.push({ type, start, end })
    }
  })

  return tokens
}

function readVarReference(
  value: string,
  tokens: readonly ValueToken[],
  frame: TokenFrame,
  closing: ValueToken,
  closingIndex: number,
): VarReference | undefined {
  const [nameToken, separator] = tokens.slice(
    frame.index + 1,
    Math.min(closingIndex, frame.index + 3),
  )

  if (nameToken?.type !== tokenTypes.Ident) {
    return undefined
  }

  const name = ident.decode(value.slice(nameToken.start, nameToken.end))

  if (!name.startsWith('--') || name.length === 2) {
    return undefined
  }

  if (separator && separator.type !== tokenTypes.Comma) {
    return undefined
  }

  return {
    name,
    nameRange: {
      start: nameToken.start,
      end: nameToken.end,
    },
    functionRange: {
      start: frame.token.start,
      end: closing.end,
    },
    ...(separator
      ? {
          fallbackRange: {
            start: separator.end,
            end: closing.start,
          },
        }
      : {}),
  }
}

/**
 * Discovers explicitly closed var() expressions in declaration values.
 *
 * Offsets are relative to the original value text.
 */
export function extractVarReferences(value: string): readonly VarReference[] {
  const tokens = tokenizeValue(value)
  const stack: TokenFrame[] = []
  const references: VarReference[] = []

  tokens.forEach((token, index) => {
    const closingType = getClosingType(token.type)

    if (closingType !== undefined) {
      stack.push({ token, index, closingType })
      return
    }

    const frame = stack.at(-1)

    if (!frame || token.type !== frame.closingType) {
      return
    }

    stack.pop()

    if (
      frame.token.type !== tokenTypes.Function ||
      ident.decode(value.slice(frame.token.start, frame.token.end - 1)).toLowerCase() !== 'var'
    ) {
      return
    }

    const reference = readVarReference(value, tokens, frame, token, index)

    if (reference) {
      references.push(reference)
    }
  })

  return references.toSorted(
    (first, second) => first.functionRange.start - second.functionRange.start,
  )
}
