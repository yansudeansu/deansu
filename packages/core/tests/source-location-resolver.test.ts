import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { createSourceLocationResolver } from '../src/index.js'

describe('createSourceLocationResolver', () => {
  const document: SourceDocument = {
    uri: 'file:///styles.css',
    languageId: 'css',
    content: 'a😀\r\nb',
  }

  it('resolves a source range with its document URI', () => {
    const resolveLocation = createSourceLocationResolver(document)

    expect(resolveLocation(1, 5)).toEqual({
      uri: document.uri,
      range: {
        start: { line: 0, column: 1, offset: 1 },
        end: { line: 1, column: 0, offset: 5 },
      },
    })
  })

  it('supports zero-length ranges', () => {
    const resolveLocation = createSourceLocationResolver(document)

    expect(resolveLocation(6, 6)).toEqual({
      uri: document.uri,
      range: {
        start: { line: 1, column: 1, offset: 6 },
        end: { line: 1, column: 1, offset: 6 },
      },
    })
  })

  it.each([
    { start: 5, end: 1 },
    { start: -1, end: 3 },
    { start: 0, end: 7 },
    { start: 0.5, end: 3 },
    { start: 0, end: Number.NaN },
  ])('rejects invalid range $start..$end', ({ start, end }) => {
    const resolveLocation = createSourceLocationResolver(document)

    expect(() => resolveLocation(start, end)).toThrow(RangeError)
  })
})
