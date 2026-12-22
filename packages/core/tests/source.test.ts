import { describe, expect, it } from 'vitest'

import { offsetToPosition } from '../src/index.js'

describe('offsetToPosition', () => {
  describe('valid offsets', () => {
    it.each([
      {
        name: 'empty document',
        content: '',
        offset: 0,
        expected: { line: 0, column: 0, offset: 0 },
      },
      {
        name: 'start of document',
        content: 'hello',
        offset: 0,
        expected: { line: 0, column: 0, offset: 0 },
      },
      {
        name: 'middle of line',
        content: 'hello',
        offset: 2,
        expected: { line: 0, column: 2, offset: 2 },
      },
      {
        name: 'end of document',
        content: 'hello',
        offset: 5,
        expected: { line: 0, column: 5, offset: 5 },
      },
      {
        name: 'LF line ending',
        content: 'hello\nworld',
        offset: 8,
        expected: { line: 1, column: 2, offset: 8 },
      },
      {
        name: 'CRLF line ending',
        content: 'hello\r\nworld',
        offset: 9,
        expected: { line: 1, column: 2, offset: 9 },
      },
      {
        name: 'CR line ending',
        content: 'hello\rworld',
        offset: 8,
        expected: { line: 1, column: 2, offset: 8 },
      },
      {
        name: 'consecutive empty lines',
        content: 'a\n\nb',
        offset: 3,
        expected: { line: 2, column: 0, offset: 3 },
      },
      {
        name: 'trailing newline',
        content: 'hello\n',
        offset: 6,
        expected: { line: 1, column: 0, offset: 6 },
      },
      {
        name: 'UTF-16 surrogate pair',
        content: 'a😀b',
        offset: 3,
        expected: { line: 0, column: 3, offset: 3 },
      },
      {
        name: 'offset between CR and LF',
        content: 'a\r\nb',
        offset: 2,
        expected: { line: 1, column: 0, offset: 2 },
      },
    ])('$name', ({ content, offset, expected }) => {
      expect(offsetToPosition(content, offset)).toEqual(expected)
    })
  })

  describe('invalid offsets', () => {
    it.each([-1, 6, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'rejects offset %s',
      (offset) => {
        expect(() => offsetToPosition('hello', offset)).toThrow(RangeError)
      },
    )
  })
})
