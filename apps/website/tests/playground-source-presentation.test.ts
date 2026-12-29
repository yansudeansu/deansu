import { describe, expect, it } from 'vitest'
import {
  formatPlaygroundPath,
  presentSourceDocument,
  presentSourceLocation,
} from '../src/playground/source-presentation.js'

describe('Playground source paths', () => {
  it('formats a root-level workspace file', () => {
    expect(formatPlaygroundPath('playground:///index.html')).toBe('index.html')
  })

  it('preserves nested workspace paths', () => {
    expect(formatPlaygroundPath('playground:///src/components/Card.vue')).toBe(
      'src/components/Card.vue',
    )
  })

  it.each([
    'file:///project/src/Card.vue',
    'https://example.com/styles.css',
    'virtual:///generated.css',
  ])('preserves a non-workspace URI: %s', (uri) => {
    expect(formatPlaygroundPath(uri)).toBe(uri)
  })
})

describe('Playground source location presentation', () => {
  it('formats one-based positions while preserving original offsets', () => {
    expect(
      presentSourceLocation({
        uri: 'playground:///src/Card.vue',
        range: {
          start: { line: 4, column: 2, offset: 40 },
          end: { line: 4, column: 8, offset: 46 },
        },
      }),
    ).toEqual({
      documentUri: 'playground:///src/Card.vue',
      label: 'src/Card.vue:5:3',
      start: 40,
      end: 46,
    })
  })

  it('preserves a source range beginning at offset zero', () => {
    expect(
      presentSourceLocation({
        uri: 'playground:///styles.css',
        range: {
          start: { line: 0, column: 0, offset: 0 },
          end: { line: 0, column: 5, offset: 5 },
        },
      }),
    ).toEqual({
      documentUri: 'playground:///styles.css',
      label: 'styles.css:1:1',
      start: 0,
      end: 5,
    })
  })

  it('preserves multiline source ranges', () => {
    expect(
      presentSourceLocation({
        uri: 'playground:///src/Card.vue',
        range: {
          start: { line: 2, column: 4, offset: 20 },
          end: { line: 5, column: 8, offset: 70 },
        },
      }),
    ).toEqual({
      documentUri: 'playground:///src/Card.vue',
      label: 'src/Card.vue:3:5',
      start: 20,
      end: 70,
    })
  })

  it('preserves zero-length source ranges', () => {
    expect(
      presentSourceLocation({
        uri: 'playground:///index.html',
        range: {
          start: { line: 0, column: 0, offset: 0 },
          end: { line: 0, column: 0, offset: 0 },
        },
      }),
    ).toEqual({
      documentUri: 'playground:///index.html',
      label: 'index.html:1:1',
      start: 0,
      end: 0,
    })
  })

  it('preserves external source identity and location labels', () => {
    expect(
      presentSourceLocation({
        uri: 'https://example.com/styles.css',
        range: {
          start: { line: 1, column: 2, offset: 12 },
          end: { line: 1, column: 7, offset: 17 },
        },
      }),
    ).toEqual({
      documentUri: 'https://example.com/styles.css',
      label: 'https://example.com/styles.css:2:3',
      start: 12,
      end: 17,
    })
  })
})

describe('Playground document-only source presentation', () => {
  it('presents a workspace document without inventing a source range', () => {
    expect(presentSourceDocument('playground:///src/Card.vue')).toEqual({
      documentUri: 'playground:///src/Card.vue',
      label: 'src/Card.vue',
    })
  })

  it('preserves an external document without inventing a source range', () => {
    expect(presentSourceDocument('file:///project/styles.css')).toEqual({
      documentUri: 'file:///project/styles.css',
      label: 'file:///project/styles.css',
    })
  })
})
