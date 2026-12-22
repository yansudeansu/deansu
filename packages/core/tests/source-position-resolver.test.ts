import { describe, expect, it } from 'vitest'

import { createSourcePositionResolver, offsetToPosition } from '../src/index.js'

describe('createSourcePositionResolver', () => {
  describe('position resolution', () => {
    it.each([
      { name: 'empty document', content: '' },
      { name: 'single line', content: 'hello world' },
      { name: 'LF line endings', content: 'hello\nworld' },
      { name: 'CRLF line endings', content: 'hello\r\nworld' },
      { name: 'CR line endings', content: 'hello\rworld' },
      { name: 'mixed line endings', content: 'a\r\nb\nc\rd' },
      { name: 'consecutive empty lines', content: 'a\n\n\nb' },
      { name: 'leading newline', content: '\nhello' },
      { name: 'trailing newline', content: 'hello\n' },
      { name: 'UTF-16 surrogate pairs', content: 'a😀b\n🎨c' },
      { name: 'Unicode with mixed line endings', content: '😀\r\n日本語\n🎨\rhello' },
    ])('$name', ({ content }) => {
      const resolvePosition = createSourcePositionResolver(content)
      const offsets = Array.from({ length: content.length + 1 }, (_, index) => index)

      expect(offsets.map(resolvePosition)).toEqual(
        offsets.map((offset) => offsetToPosition(content, offset)),
      )
    })
  })

  describe('invalid offsets', () => {
    it.each([-1, 6, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'rejects offset %s',
      (offset) => {
        const resolvePosition = createSourcePositionResolver('hello')

        expect(() => resolvePosition(offset)).toThrow(RangeError)
      },
    )
  })

  it('creates independent resolvers', () => {
    const first = createSourcePositionResolver('a\nb')
    const second = createSourcePositionResolver('abc')

    expect(first(2)).toEqual({ line: 1, column: 0, offset: 2 })
    expect(second(2)).toEqual({ line: 0, column: 2, offset: 2 })
  })
})
