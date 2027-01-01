import { tokenize, tokenTypes } from 'css-tree'

/**
 * Checks whether a token ends with an explicitly authored,
 * unescaped closing character.
 */
function hasClosingCharacter(token: string, character: string): boolean {
  if (token.length < 2 || !token.endsWith(character)) {
    return false
  }

  let escapes = 0

  for (let index = token.length - 2; index >= 0 && token[index] === '\\'; index -= 1) {
    escapes += 1
  }

  return escapes % 2 === 0
}

/**
 * Checks authored token completeness using CSS Tree's tokenizer.
 *
 * This does not establish property grammar validity, computed-value
 * validity or browser recovery behaviour.
 */
export function hasCompleteValueTokens(value: string): boolean {
  const expectedClosers: number[] = []
  let complete = true

  tokenize(value, (type, start, end) => {
    if (!complete) return

    switch (type) {
      case tokenTypes.Function:
      case tokenTypes.LeftParenthesis:
        expectedClosers.push(tokenTypes.RightParenthesis)
        break

      case tokenTypes.LeftSquareBracket:
        expectedClosers.push(tokenTypes.RightSquareBracket)
        break

      case tokenTypes.LeftCurlyBracket:
        expectedClosers.push(tokenTypes.RightCurlyBracket)
        break

      case tokenTypes.RightParenthesis:
      case tokenTypes.RightSquareBracket:
      case tokenTypes.RightCurlyBracket:
        complete = expectedClosers.pop() === type
        break

      case tokenTypes.BadString:
      case tokenTypes.BadUrl:
        complete = false
        break

      case tokenTypes.String: {
        const token = value.slice(start, end)
        const quote = token[0]

        complete = (quote === '"' || quote === "'") && hasClosingCharacter(token, quote)
        break
      }

      case tokenTypes.Url:
        complete = hasClosingCharacter(value.slice(start, end), ')')
        break

      case tokenTypes.Comment: {
        const token = value.slice(start, end)
        complete = token.length >= 4 && token.endsWith('*/')
        break
      }
    }
  })

  return complete && expectedClosers.length === 0
}
