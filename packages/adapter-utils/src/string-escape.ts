interface DecodedEscape {
  readonly value: string
  readonly length: number
}

const simpleEscapes: Readonly<Record<string, string>> = {
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
}

function decodeHexadecimalEscape(digits: string, length: number): DecodedEscape | undefined {
  if (!/^[0-9a-fA-F]+$/.test(digits)) {
    return undefined
  }

  const codePoint = Number.parseInt(digits, 16)

  if (codePoint > 0x10ffff) {
    return undefined
  }

  return {
    value: String.fromCodePoint(codePoint),
    length,
  }
}

export function decodeStringEscape(raw: string, offset: number): DecodedEscape | undefined {
  if (raw[offset] !== '\\') {
    return undefined
  }

  const character = raw[offset + 1]

  if (character === undefined) {
    return undefined
  }

  switch (character) {
    case '\r':
      return {
        value: '',
        length: raw[offset + 2] === '\n' ? 3 : 2,
      }

    case '\n':
    case '\u2028':
    case '\u2029':
      return { value: '', length: 2 }

    case 'x': {
      const digits = raw.slice(offset + 2, offset + 4)

      return digits.length === 2 ? decodeHexadecimalEscape(digits, 4) : undefined
    }

    case 'u': {
      if (raw[offset + 2] === '{') {
        const end = raw.indexOf('}', offset + 3)

        return end === -1
          ? undefined
          : decodeHexadecimalEscape(raw.slice(offset + 3, end), end - offset + 1)
      }

      const digits = raw.slice(offset + 2, offset + 6)

      return digits.length === 4 ? decodeHexadecimalEscape(digits, 6) : undefined
    }

    case '0':
      return /[0-9]/.test(raw[offset + 2] ?? '') ? undefined : { value: '\0', length: 2 }

    default:
      if (/[1-9]/.test(character)) {
        return undefined
      }

      return {
        value: Object.hasOwn(simpleEscapes, character)
          ? (simpleEscapes[character] ?? character)
          : character,
        length: 2,
      }
  }
}
