import { decodeStringEscape } from './string-escape.js'
import { createStringMapping } from './string-mapping.js'
import type { MappedString } from './string-mapping.js'

export function mapJavaScriptString(
  raw: string,
  expectedValue: string,
  kind: 'string' | 'template',
): MappedString | undefined {
  const mapping = createStringMapping()
  let offset = 0
  let literalStart = 0

  while (offset < raw.length) {
    const character = raw[offset]

    if (character === '\\') {
      mapping.appendLiteral(raw.slice(literalStart, offset), literalStart)

      const escape = decodeStringEscape(raw, offset)

      if (!escape) {
        return undefined
      }

      const end = offset + escape.length

      mapping.append(escape.value, offset, end)

      offset = end
      literalStart = end
      continue
    }

    if (kind === 'template' && character === '\r') {
      mapping.appendLiteral(raw.slice(literalStart, offset), literalStart)

      const end = offset + (raw[offset + 1] === '\n' ? 2 : 1)

      mapping.append('\n', offset, end)

      offset = end
      literalStart = end
      continue
    }

    offset += 1
  }

  mapping.appendLiteral(raw.slice(literalStart), literalStart)

  return mapping.finish(expectedValue)
}
