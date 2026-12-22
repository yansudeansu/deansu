import type { SourceLocation, StyleRule } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { extractCustomProperties } from '../src/custom-property.js'
import { parseCssDocument } from '../src/parser.js'
import { createCssSourceReader } from '../src/source.js'
import { normalizeStylesheet } from '../src/stylesheet.js'

function extract(content: string) {
  const document = {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }

  const parsed = parseCssDocument(document)

  if (!parsed.stylesheet) {
    throw new Error('Expected a CSS stylesheet')
  }

  const source = createCssSourceReader(document)
  const normalized = normalizeStylesheet(parsed.stylesheet, source)

  return extractCustomProperties(normalized.rules, source)
}

function slice(content: string, location: SourceLocation) {
  return content.slice(location.range.start.offset, location.range.end.offset)
}

describe('extractCustomProperties', () => {
  it('extracts custom property definitions in source order', () => {
    const result = extract(`
:root {
  --primary: red;
  color: blue;
  --secondary: green !important;
  --empty: ;
}
`)

    expect(result.definitions.map((definition) => definition.name)).toEqual([
      '--primary',
      '--secondary',
      '--empty',
    ])

    expect(result.definitions[1]?.declaration.important).toBe(true)
    expect(result.definitions[2]?.declaration.value).toBe(' ')
    expect(result.references).toEqual([])
  })

  it('preserves definition names and source locations', () => {
    const content = '/* 🎨 */\r\n:root { --primary: red; }'
    const result = extract(content)

    expect(result.definitions).toMatchObject([
      {
        name: '--primary',
        location: {
          uri: 'file:///styles.css',
          range: {
            start: { line: 1, column: 8, offset: 18 },
            end: { line: 1, column: 17, offset: 27 },
          },
        },
        declaration: {
          property: '--primary',
          provenance: { kind: 'authored' },
        },
      },
    ])
  })

  it('decodes escaped names without changing authored source text', () => {
    const content = String.raw`:root { --\63 olor: red; color: var(--\63 olor); }`
    const result = extract(content)

    expect(result.definitions.map((definition) => definition.name)).toEqual(['--color'])
    expect(result.references.map((reference) => reference.name)).toEqual(['--color'])

    expect(result.definitions.map((definition) => slice(content, definition.location))).toEqual([
      String.raw`--\63 olor`,
    ])

    expect(result.references.map((reference) => slice(content, reference.location))).toEqual([
      String.raw`--\63 olor`,
    ])
  })

  it('preserves case-sensitive names', () => {
    const result = extract(':root { --Brand: red; --brand: blue; color: var(--Brand); }')

    expect(result.definitions.map((definition) => definition.name)).toEqual(['--Brand', '--brand'])

    expect(result.references.map((reference) => reference.name)).toEqual(['--Brand'])
  })

  it('extracts references from custom and ordinary declaration values', () => {
    const result = extract(`
:root {
  --accent: var(--primary);
  color: var(--accent);
  margin: calc(var(--spacing) * 2);
}
`)

    expect(
      result.references.map((reference) => ({
        name: reference.name,
        property: reference.declaration.property,
      })),
    ).toEqual([
      { name: '--primary', property: '--accent' },
      { name: '--accent', property: 'color' },
      { name: '--spacing', property: 'margin' },
    ])
  })

  it('preserves original function, name and fallback locations', () => {
    const content = '/* 🎨 */\r\n.card { color: var(--primary, var(--secondary, blue)); }'
    const result = extract(content)

    expect(
      result.references.map((reference) => ({
        name: slice(content, reference.location),
        expression: slice(content, reference.functionLocation),
        fallback:
          reference.fallback === undefined
            ? undefined
            : slice(content, reference.fallback.location),
      })),
    ).toEqual([
      {
        name: '--primary',
        expression: 'var(--primary, var(--secondary, blue))',
        fallback: ' var(--secondary, blue)',
      },
      {
        name: '--secondary',
        expression: 'var(--secondary, blue)',
        fallback: ' blue',
      },
    ])

    expect(result.references[0]?.location.range.start).toEqual({
      line: 1,
      column: 19,
      offset: 29,
    })
  })

  it('distinguishes empty fallbacks from absent fallbacks', () => {
    const result = extract('.card { color: var(--color); margin: var(--spacing,); }')

    expect(result.references[0]?.fallback).toBeUndefined()
    expect(result.references[1]?.fallback).toMatchObject({ text: '' })

    expect(result.references[1]?.fallback?.location.range.start).toEqual(
      result.references[1]?.fallback?.location.range.end,
    )
  })

  it('extracts references from arbitrary custom property token sequences', () => {
    const result = extract(':root { --tokens: { color: var(--primary); }; }')

    expect(result.definitions.map((definition) => definition.name)).toEqual(['--tokens'])
    expect(result.references.map((reference) => reference.name)).toEqual(['--primary'])
  })

  it('ignores apparent references inside comments and strings', () => {
    const result = extract(`
:root {
  --text: "var(--ignored)";
  --color: /* var(--ignored) */ var(--actual);
  content: "var(--ignored)";
}
`)

    expect(result.references.map((reference) => reference.name)).toEqual(['--actual'])
  })

  it('retains conditional, scoped and layered contexts', () => {
    const result = extract(`
@layer components {
  @media screen {
    @scope (.card) {
      .button {
        --color: var(--primary);
      }
    }
  }
}
`)

    const definition = result.definitions[0]
    const reference = result.references[0]

    expect(definition?.context).toMatchObject({
      selectors: [{ text: '.button' }],
      conditions: [{ kind: 'media' }],
      scopes: [{ kind: 'css-scope' }],
      layers: [{ name: 'components' }],
      nesting: [],
      selectorOrigin: 'authored',
    })

    expect(reference?.context).toEqual(definition?.context)
  })

  it('preserves inherited declaration contexts without duplicating occurrences', () => {
    const result = extract(`
:root {
  --base: red;

  @media screen {
    --base: blue;
    color: var(--base);
  }

  --accent: var(--base);
}
`)

    expect(
      result.definitions.map((definition) => ({
        name: definition.name,
        origin: definition.context.selectorOrigin,
        conditions: definition.context.conditions.map((condition) => condition.kind),
      })),
    ).toEqual([
      { name: '--base', origin: 'authored', conditions: [] },
      { name: '--base', origin: 'inherited', conditions: ['media'] },
      { name: '--accent', origin: 'inherited', conditions: [] },
    ])

    expect(result.references.map((reference) => reference.name)).toEqual(['--base', '--base'])
  })

  it('retains nesting context', () => {
    const result = extract(`
.card {
  & .title {
    --color: var(--primary);
  }
}
`)

    expect(result.definitions[0]?.context.nesting).toMatchObject([
      { selectors: [{ text: '.card' }] },
    ])

    expect(result.references[0]?.context.selectors).toMatchObject([{ text: '& .title' }])
  })

  it('does not fabricate missing property or value locations', () => {
    const document = {
      uri: 'file:///styles.css',
      languageId: 'css',
      content: '--color: var(--primary)',
    }

    const source = createCssSourceReader(document)
    const location = source.resolveLocation(0, document.content.length)

    const rule: StyleRule = {
      selectors: [],
      declarations: [
        {
          property: '--color',
          value: 'var(--primary)',
          important: false,
          location,
          provenance: { kind: 'authored' },
        },
      ],
      conditions: [],
      scopes: [],
      location,
      provenance: { kind: 'authored' },
    }

    expect(extractCustomProperties([rule], source)).toEqual({
      definitions: [],
      references: [],
    })
  })

  it('handles empty stylesheets', () => {
    expect(extract('')).toEqual({
      definitions: [],
      references: [],
    })
  })
})
