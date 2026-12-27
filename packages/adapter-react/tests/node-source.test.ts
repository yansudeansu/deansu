import type { Identifier } from '@babel/types'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { getNodeLocation, getNodeText } from '../src/node-source.js'
import { createReactSource } from '../src/source.js'

const document: SourceDocument = {
  uri: 'file:///Example.jsx',
  languageId: 'javascriptreact',
  content: 'const card = <div />',
}

const source = createReactSource(document)

function createNode(start?: number | null, end?: number | null): Identifier {
  return {
    type: 'Identifier',
    name: 'card',
    ...(start !== undefined ? { start } : {}),
    ...(end !== undefined ? { end } : {}),
  }
}

describe('React node source locations', () => {
  it('preserves valid authored source ranges', () => {
    const node = createNode(6, 10)

    expect(getNodeLocation(node, source)).toEqual({
      uri: document.uri,
      range: {
        start: { line: 0, column: 6, offset: 6 },
        end: { line: 0, column: 10, offset: 10 },
      },
    })

    expect(getNodeText(node, source)).toBe('card')
  })

  it('preserves zero-length source ranges', () => {
    const node = createNode(6, 6)

    expect(getNodeLocation(node, source)).toEqual({
      uri: document.uri,
      range: {
        start: { line: 0, column: 6, offset: 6 },
        end: { line: 0, column: 6, offset: 6 },
      },
    })

    expect(getNodeText(node, source)).toBe('')
  })

  it.each([
    { start: undefined, end: 10 },
    { start: 6, end: undefined },
    { start: null, end: 10 },
    { start: 6, end: null },
    { start: 6.5, end: 10 },
    { start: 6, end: 10.5 },
    { start: Number.NaN, end: 10 },
    { start: 6, end: Number.NaN },
    { start: Number.NEGATIVE_INFINITY, end: 10 },
    { start: 6, end: Number.POSITIVE_INFINITY },
    { start: -1, end: 10 },
    { start: 10, end: 6 },
  ])('rejects invalid source offsets $start to $end', ({ start, end }) => {
    const node = createNode(start, end)

    expect(getNodeLocation(node, source)).toBeUndefined()
    expect(getNodeText(node, source)).toBeUndefined()
  })
})
