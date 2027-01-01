import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createCssAdapter, cssAdapter, extractCssImports } from '../src/index.js'
import * as parser from '../src/parser.js'

function createDocument(content: string, languageId = 'css'): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId,
    content,
  }
}

describe('cssAdapter', () => {
  it('exposes styling adapter metadata', () => {
    expect(cssAdapter.id).toBe('css')
    expect(cssAdapter.kind).toBe('styling')
    expect(cssAdapter.supportedLanguageIds).toEqual(['css'])
  })

  it('analyzes a valid CSS document', async () => {
    const document = createDocument('.button { color: red; }')
    const result = await cssAdapter.analyze(document)
    const location = {
      uri: document.uri,
      range: {
        start: { line: 0, column: 0, offset: 0 },
        end: { line: 0, column: 7, offset: 7 },
      },
    }

    expect(result).toMatchObject({
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      rules: [
        {
          selectors: [{ text: '.button' }],
          declarations: [{ property: 'color', value: 'red' }],
        },
      ],
      classDefinitions: [
        {
          name: 'button',
          location,
          selectorLocation: location,
          scopes: [{ kind: 'global' }],
          provenance: { kind: 'authored' },
        },
      ],
      customProperties: {
        definitions: [],
        references: [],
      },
    })
  })

  it('analyzes an empty CSS document', async () => {
    const document = createDocument('')
    const result = await cssAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      rules: [],
      classDefinitions: [],
      imports: [],
      customPropertyRegistrations: { complete: true, registrations: [] },
      customProperties: {
        definitions: [],
        references: [],
      },
    })
  })

  it('exposes normalized stylesheet imports', async () => {
    const document = createDocument(`
      @import './tokens.css';
      @import url('./theme.css') layer(theme);
      .button { color: red; }
      @import './late.css';
    `)

    const result = await cssAdapter.analyze(document)

    expect(result.imports).toEqual(extractCssImports(document).imports)
    expect(result.imports).toMatchObject([
      { specifier: './tokens.css', placement: 'leading' },
      {
        specifier: './theme.css',
        placement: 'leading',
        modifiers: 'layer(theme)',
      },
      { specifier: './late.css', placement: 'late' },
    ])
    expect(result.classDefinitions.map(({ name }) => name)).toEqual(['button'])
  })

  it('preserves escaped and repeated import evidence across discovery APIs', async () => {
    const document = createDocument(String.raw`
      @import "./sh\61 red.css";
      @import url(./shared.css) screen;
      @import url("./sh\61 red.css");
      .button { color: red; }
    `)

    const extracted = extractCssImports(document)
    const result = await cssAdapter.analyze(document)

    expect(extracted.diagnostics).toEqual([])
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.imports).toEqual(extracted.imports)
    expect(result.imports).toHaveLength(3)
    expect(result.imports?.map(({ specifier }) => specifier)).toEqual([
      './shared.css',
      './shared.css',
      './shared.css',
    ])
    expect(result.classDefinitions.map(({ name }) => name)).toEqual(['button'])
  })

  it('preserves imports after recoverable syntax errors', async () => {
    const document = createDocument("@import './tokens.css'; .broken { color red; height: 1px; }")

    const result = await cssAdapter.analyze(document)

    expect(result.status).toBe('partial')
    expect(result.imports).toEqual(extractCssImports(document).imports)
    expect(result.imports).toHaveLength(1)
    expect(result.diagnostics.map(({ code }) => code)).toEqual(['css-syntax-error'])
  })

  it('discovers imports without parsing the stylesheet twice', async () => {
    const parse = vi.spyOn(parser, 'parseCssDocument')

    try {
      const result = await cssAdapter.analyze(createDocument("@import './tokens.css'; .button {}"))

      expect(result.imports).toHaveLength(1)
      expect(parse).toHaveBeenCalledTimes(1)
    } finally {
      parse.mockRestore()
    }
  })

  it('discovers imports with additional selector argument grammars', async () => {
    const adapter = createCssAdapter({
      selectorArgumentPseudos: ['deep'],
    })

    const result = await adapter.analyze(
      createDocument("@import './theme.css'; .card :deep(.label) {}"),
    )

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-unsupported-specificity',
        severity: 'warning',
        source: 'css',
      },
    ])
    expect(result.imports).toMatchObject([{ specifier: './theme.css', placement: 'leading' }])
    expect(result.classDefinitions.map(({ name }) => name)).toContain('label')
  })

  it('leaves import discovery unavailable when parsing fails', async () => {
    const parse = vi.spyOn(parser, 'parseCssDocument').mockReturnValueOnce({
      stylesheet: undefined,
      diagnostics: [
        {
          code: 'css-parse-failed',
          severity: 'error',
          message: 'Parser failed',
          source: 'css',
        },
      ],
    })

    try {
      const result = await cssAdapter.analyze(createDocument("@import './tokens.css';"))

      expect(result.status).toBe('failed')
      expect(result).not.toHaveProperty('imports')
      expect(result.diagnostics).toHaveLength(1)
    } finally {
      parse.mockRestore()
    }
  })

  it('exposes custom property definitions and references', async () => {
    const result = await cssAdapter.analyze(
      createDocument(`
:root {
  --primary: red;
  --accent: var(--primary, blue);
}

.button {
  color: var(--accent);
}
`),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(result.customProperties).toMatchObject({
      definitions: [
        {
          name: '--primary',
          declaration: { property: '--primary' },
          context: { selectors: [{ text: ':root' }] },
        },
        {
          name: '--accent',
          declaration: { property: '--accent' },
          context: { selectors: [{ text: ':root' }] },
        },
      ],
      references: [
        {
          name: '--primary',
          declaration: { property: '--accent' },
          fallback: { text: ' blue' },
        },
        {
          name: '--accent',
          declaration: { property: 'color' },
          context: { selectors: [{ text: '.button' }] },
        },
      ],
    })

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['button'])
  })

  it('preserves custom property values containing arbitrary token sequences', async () => {
    const result = await cssAdapter.analyze(
      createDocument(':root { --tokens: { color: var(--primary); }; }'),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(result.customProperties).toMatchObject({
      definitions: [{ name: '--tokens' }],
      references: [{ name: '--primary' }],
    })
  })

  it('preserves custom property findings after recoverable syntax errors', async () => {
    const result = await cssAdapter.analyze(
      createDocument(':root { color red; --primary: blue; background: var(--primary); }'),
    )

    expect(result.status).toBe('partial')

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-syntax-error',
        severity: 'error',
      },
    ])

    expect(result.customProperties).toMatchObject({
      definitions: [{ name: '--primary' }],
      references: [{ name: '--primary' }],
    })
  })

  it('returns partial results for recoverable syntax errors', async () => {
    const result = await cssAdapter.analyze(createDocument('.broken { color red; height: 1px; }'))

    expect(result.status).toBe('partial')

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-syntax-error',
        severity: 'error',
      },
    ])

    expect(result.rules[0]?.declarations).toMatchObject([
      {
        property: 'height',
        value: '1px',
      },
    ])

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['broken'])
  })

  it('returns partial results for unsupported at-rule blocks', async () => {
    const result = await cssAdapter.analyze(
      createDocument('@keyframes fade { from { opacity: 0; } } .button {}'),
    )

    expect(result.status).toBe('partial')

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-unsupported-at-rule',
        severity: 'info',
      },
    ])

    expect(result.rules.map((rule) => rule.selectors[0]?.text)).toEqual(['.button'])
    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['button'])
  })

  it('rejects unsupported source languages', async () => {
    const document = createDocument('$color: red;', 'scss')
    const result = await cssAdapter.analyze(document)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'css-unsupported-language',
          severity: 'error',
          message: 'Unsupported language: scss',
          source: 'css',
        },
      ],
      rules: [],
      classDefinitions: [],
    })
  })

  it('preserves valid rules after an invalid selector', async () => {
    const result = await cssAdapter.analyze(
      createDocument('. { color: red; } .valid { color: blue; }'),
    )

    expect(result.status).toBe('partial')
    expect(result.rules.map((rule) => rule.selectors[0]?.text)).toEqual(['.valid'])
    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['valid'])

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'css-syntax-error',
      'css-unresolved-selectors',
    ])
  })

  it('reports declarations without an enclosing selector', async () => {
    const result = await cssAdapter.analyze(createDocument('@media screen { color: red; }'))

    expect(result.status).toBe('partial')
    expect(result.rules).toEqual([])
    expect(result.classDefinitions).toEqual([])
    expect(result.diagnostics.length).toBeGreaterThan(0)

    expect(result.diagnostics.every((diagnostic) => diagnostic.code === 'css-syntax-error')).toBe(
      true,
    )
  })
})
