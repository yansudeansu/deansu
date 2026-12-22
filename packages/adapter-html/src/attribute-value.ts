import { DecodingMode, HtmlEntityDecoder } from 'entities/decode'

interface AttributeValueRange {
  readonly startOffset: number
  readonly endOffset: number
}

interface MappedAttributeValue {
  readonly value: string
  readonly ranges: readonly AttributeValueRange[]
}

function mapLiteral(value: string, startOffset: number): MappedAttributeValue {
  return {
    value: value.replaceAll('\0', '\uFFFD'),
    ranges: Array.from({ length: value.length }, (_, index) => ({
      startOffset: startOffset + index,
      endOffset: startOffset + index + 1,
    })),
  }
}

/**
 * Decodes an HTML attribute value while mapping each UTF-16 code unit
 * to its original source range.
 *
 * Offsets are relative to the original attribute value.
 */
export function mapAttributeValue(rawValue: string): MappedAttributeValue {
  const characters: string[] = []

  const decoder = new HtmlEntityDecoder((codePoint) => {
    characters.push(String.fromCodePoint(codePoint))
  })

  const parts = Array.from(
    rawValue.matchAll(/&[^&\r]*|\r\n?|[^&\r]+/g),
    ({ 0: text, index: startOffset }): MappedAttributeValue => {
      if (text.startsWith('\r')) {
        return {
          value: '\n',
          ranges: [
            {
              startOffset,
              endOffset: startOffset + text.length,
            },
          ],
        }
      }

      if (text.startsWith('&')) {
        characters.length = 0
        decoder.startEntity(DecodingMode.Attribute)

        const result = decoder.write(rawValue, startOffset + 1)
        const consumed = result === -1 ? decoder.end() : result

        if (consumed > 0) {
          const decoded = characters.join('')
          const remainder = mapLiteral(text.slice(consumed), startOffset + consumed)

          const range = {
            startOffset,
            endOffset: startOffset + consumed,
          }

          return {
            value: decoded + remainder.value,
            ranges: [...Array.from({ length: decoded.length }, () => range), ...remainder.ranges],
          }
        }
      }

      return mapLiteral(text, startOffset)
    },
  )

  return {
    value: parts.map((part) => part.value).join(''),
    ranges: parts.flatMap((part) => part.ranges),
  }
}
