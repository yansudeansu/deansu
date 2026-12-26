import { describe, expect, it, vi } from 'vitest'

import * as parser from '../src/parser.js'
import { extractCssImports } from '../src/stylesheet-import.js'

function extract(content: string) {
  return extractCssImports({
    uri: 'playground:///index.css',
    languageId: 'css',
    content,
  })
}

describe('CSS stylesheet imports', () => {
  it('returns no imports for an empty stylesheet', () => {
    expect(extract('').imports).toEqual([])
  })

  it('extracts imports in authored order', () => {
    const result = extract(`
      @import './tokens.css';
      @import "./global.css";
      @import url('./buttons.css');
      @import url(overrides.css);
    `)

    expect(result.imports.map((item) => item.specifier)).toEqual([
      './tokens.css',
      './global.css',
      './buttons.css',
      'overrides.css',
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('preserves the locations of rules and their targets', () => {
    const content = "\n@import './buttons.css';\n"
    const result = extract(content)
    const item = result.imports[0]

    expect(item?.location.uri).toBe('playground:///index.css')
    expect(item?.location.range.start.line).toBe(1)

    const range = item?.specifierLocation.range

    expect(range).toBeDefined()

    if (!range) {
      throw new Error('Expected an import target location')
    }

    expect(content.slice(range.start.offset, range.end.offset)).toBe("'./buttons.css'")
  })

  it('preserves repeated imports', () => {
    const result = extract(`
      @import './buttons.css';
      @import './buttons.css';
    `)

    expect(result.imports).toHaveLength(2)
  })

  it('preserves external targets without resolving them', () => {
    const result = extract(`
      @import 'https://example.com/styles.css';
    `)

    expect(result.imports[0]?.specifier).toBe('https://example.com/styles.css')
  })

  it('preserves layer and media modifiers', () => {
    const result = extract(`
      @import './components.css' layer(components);
      @import './responsive.css' screen;
    `)

    expect(result.imports.map((item) => item.modifiers)).toEqual(['layer(components)', 'screen'])
  })

  it('recognizes leading imports after layer declarations', () => {
    const result = extract(`
      @layer tokens, components;
      @import './tokens.css';
    `)

    expect(result.imports[0]?.placement).toBe('leading')
  })

  it('distinguishes imports after style rules', () => {
    const result = extract(`
      @import './base.css';
      body { margin: 0; }
      @import './late.css';
    `)

    expect(result.imports.map((item) => item.placement)).toEqual(['leading', 'late'])
  })

  it('ignores import-like text in comments and declarations', () => {
    const result = extract(`
      /* @import './comment.css'; */

      p::before {
        content: "@import './string.css';";
      }
    `)

    expect(result.imports).toEqual([])
  })

  it('excludes nested imports', () => {
    const result = extract(`
      @media screen {
        @import './nested.css';
      }
    `)

    expect(result.imports).toEqual([])
  })

  it.each(['@import;', '@import "./ignored.css" {}', '@import screen;', '@\\69mport screen;'])(
    'ignores malformed import rules: %s',
    (invalid) => {
      const result = extract(invalid + "\n@import './valid.css';")

      expect(result.imports.map((item) => item.specifier)).toEqual(['./valid.css'])
    },
  )

  it('recognizes escaped import names', () => {
    const result = extract('@\\69mport "./tokens.css";')

    expect(result.imports[0]).toMatchObject({
      specifier: './tokens.css',
      placement: 'leading',
    })
  })

  it('preserves diagnostics when parsing cannot produce a stylesheet', () => {
    const diagnostics = [
      {
        code: 'css-parse-failed',
        severity: 'error',
        message: 'Parser failed',
        source: 'css',
      },
    ] as const

    const parse = vi.spyOn(parser, 'parseCssDocument').mockReturnValueOnce({
      stylesheet: undefined,
      diagnostics,
    })

    try {
      expect(extract("@import './tokens.css';")).toEqual({
        imports: [],
        diagnostics,
      })
    } finally {
      parse.mockRestore()
    }
  })
})
