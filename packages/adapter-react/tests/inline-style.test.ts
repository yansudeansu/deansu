import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyze(
  content: string,
  languageId: SourceDocument['languageId'] = 'javascriptreact',
) {
  const document: SourceDocument = {
    uri: 'file:///Example',
    languageId,
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result
}

async function analyzeEntries(
  expression: string,
  languageId: SourceDocument['languageId'] = 'javascriptreact',
) {
  const content = `const view = <div style={${expression}} />`
  const result = await analyze(content, languageId)

  expect(result.inlineStyles).toHaveLength(1)

  return result.inlineStyles?.[0]?.entries ?? []
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('React static inline style properties', () => {
  it.each([
    ["'red'", 'red'],
    ['"blue"', 'blue'],
    ["''", ''],
    ['0', 0],
    ['8', 8],
    ['0.5', 0.5],
    ['-8', -8],
    ['+8', 8],
    ['-0', -0],
    ['1e3', 1000],
    ['0xff', 255],
    ['0b1010', 10],
    ['0o10', 8],
    ['1_000', 1000],
    ['true', true],
    ['false', false],
    ['null', null],
    ['`red`', 'red'],
    ['``', ''],
    [String.raw`'r\u0065d'`, 'red'],
    [String.raw`'\u{1F680}'`, '🚀'],
    ['`' + String.raw`r\u0065d` + '`', 'red'],
  ] as const)('preserves the source-level value of %s', async (expression, value) => {
    const entries = await analyzeEntries(`{ color: ${expression} }`)

    expect(entries).toHaveLength(1)

    expect(entries[0]).toMatchObject({
      kind: 'static',
      property: 'color',
      value,
    })
  })

  it('preserves authored property names without CSS normalization', async () => {
    const entries = await analyzeEntries(`{
      marginTop: 8,
      WebkitTransform: 'scale(1)',
      msTransition: 'none',
      '--accent': '#2563eb',
      'font-size': '1rem',
      'backgroundColor': 'red'
    }`)

    expect(entries).toMatchObject([
      { kind: 'static', property: 'marginTop', value: 8 },
      { kind: 'static', property: 'WebkitTransform', value: 'scale(1)' },
      { kind: 'static', property: 'msTransition', value: 'none' },
      { kind: 'static', property: '--accent', value: '#2563eb' },
      { kind: 'static', property: 'font-size', value: '1rem' },
      { kind: 'static', property: 'backgroundColor', value: 'red' },
    ])
  })

  it('preserves custom property values without interpreting CSS', async () => {
    const entries = await analyzeEntries(`{
      '--accent': '#2563eb',
      color: 'var(--accent)',
      width: 'calc(100% - 1rem)'
    }`)

    expect(entries).toMatchObject([
      { kind: 'static', property: '--accent', value: '#2563eb' },
      { kind: 'static', property: 'color', value: 'var(--accent)' },
      { kind: 'static', property: 'width', value: 'calc(100% - 1rem)' },
    ])
  })

  it('preserves decoded property names and original authored key ranges', async () => {
    const content = String.raw`const view = <div style={{ 'c\u006flor': 'red', margin\u0054op: 8 }} />`
    const result = await analyze(content)
    const entries = result.inlineStyles?.[0]?.entries ?? []

    expect(entries).toMatchObject([
      { kind: 'static', property: 'color', value: 'red' },
      { kind: 'static', property: 'marginTop', value: 8 },
    ])

    expect(
      entries.map((entry) =>
        'propertyLocation' in entry ? readText(content, entry.propertyLocation) : undefined,
      ),
    ).toEqual([String.raw`'c\u006flor'`, String.raw`margin\u0054op`])
  })

  it('preserves repeated authored properties without applying precedence', async () => {
    const entries = await analyzeEntries(`{
      color: 'red',
      color: 'blue',
      color: selectedColor
    }`)

    expect(entries).toMatchObject([
      { kind: 'static', property: 'color', value: 'red' },
      { kind: 'static', property: 'color', value: 'blue' },
      { kind: 'unresolved', property: 'color', expression: 'selectedColor' },
    ])

    expect(new Set(entries.map(({ location }) => location.range.start.offset)).size).toBe(3)
  })

  it('preserves empty inline style objects', async () => {
    expect(await analyzeEntries('{}')).toEqual([])
  })
})

describe('React unresolved inline style property values', () => {
  it.each([
    'selectedColor',
    'theme.color',
    'theme?.color',
    "theme['color']",
    "active ? 'red' : 'blue'",
    "active && 'red'",
    "selectedColor || 'red'",
    "selectedColor ?? 'red'",
    'getColor()',
    "'red' + suffix",
    '`color-${variant}`',
    'undefined',
    'NaN',
    'Infinity',
    '-Infinity',
    '1e999',
    '-1e999',
    '+1e999',
    '8n',
    '-8n',
    '!active',
    '~8',
    '-spacing',
    '+spacing',
    '[1, 2]',
    '{ value: 8 }',
    '() => 8',
    '/red/',
    '<Label />',
  ])('preserves runtime-dependent property value %s', async (expression) => {
    const content = `const view = <div style={{ color: ${expression} }} />`
    const result = await analyze(content)
    const entries = result.inlineStyles?.[0]?.entries ?? []

    expect(entries).toHaveLength(1)

    const [entry] = entries

    expect(entry).toMatchObject({
      kind: 'unresolved',
      property: 'color',
      expression,
    })

    expect(readText(content, entry?.location)).toBe(`color: ${expression}`)

    expect(
      entry && 'valueLocation' in entry ? readText(content, entry.valueLocation) : undefined,
    ).toBe(expression)

    expect(entry).not.toHaveProperty('value')
  })

  it('does not resolve shorthand properties from surrounding declarations', async () => {
    const content = `
const color = 'red'
const view = <div style={{ color }} />
`

    const result = await analyze(content)
    const [entry] = result.inlineStyles?.[0]?.entries ?? []

    expect(entry).toMatchObject({
      kind: 'unresolved',
      property: 'color',
      expression: 'color',
    })

    if (!entry || !('propertyLocation' in entry)) {
      throw new Error('Expected an authored inline style property')
    }

    expect(entry.propertyLocation).toEqual(entry.valueLocation)
    expect(entry.location).toEqual(entry.propertyLocation)
  })

  it('preserves TypeScript-wrapped property values as unresolved', async () => {
    const entries = await analyzeEntries("{ color: 'red' as string }", 'typescriptreact')

    expect(entries).toMatchObject([
      {
        kind: 'unresolved',
        property: 'color',
        expression: "'red' as string",
      },
    ])
  })
})

describe('React unresolved inline style object members', () => {
  it.each([
    '...baseStyles',
    "...{ color: 'red' }",
    '[property]: 8',
    "['color']: 'red'",
    '1: 8',
    "color() { return 'red' }",
    "get color() { return 'red' }",
    'set color(value) {}',
    '__proto__: baseStyles',
    "'__proto__': baseStyles",
  ])('preserves unsupported object member %s', async (member) => {
    const content = `const view = <div style={{ ${member} }} />`
    const result = await analyze(content)
    const entries = result.inlineStyles?.[0]?.entries ?? []

    expect(entries).toHaveLength(1)

    expect(entries[0]).toMatchObject({
      kind: 'unresolved',
      expression: member,
    })

    expect(entries[0]).not.toHaveProperty('property')
    expect(entries[0]).not.toHaveProperty('propertyLocation')
    expect(entries[0]).not.toHaveProperty('valueLocation')
    expect(readText(content, entries[0]?.location)).toBe(member)
  })

  it('distinguishes shorthand __proto__ from prototype setters', async () => {
    const entries = await analyzeEntries('{ __proto__ }')

    expect(entries).toMatchObject([
      {
        kind: 'unresolved',
        property: '__proto__',
        expression: '__proto__',
      },
    ])
  })

  it('preserves static properties and unresolved members in authored order', async () => {
    const entries = await analyzeEntries(`{
      color: 'red',
      ...baseStyles,
      opacity: active ? 1 : 0.5,
      [property]: 8,
      marginTop: 8
    }`)

    expect(entries).toMatchObject([
      { kind: 'static', property: 'color', value: 'red' },
      { kind: 'unresolved', expression: '...baseStyles' },
      {
        kind: 'unresolved',
        property: 'opacity',
        expression: 'active ? 1 : 0.5',
      },
      { kind: 'unresolved', expression: '[property]: 8' },
      { kind: 'static', property: 'marginTop', value: 8 },
    ])

    expect(entries[1]).not.toHaveProperty('property')
    expect(entries[3]).not.toHaveProperty('property')
  })
})

describe('React unresolved inline style expressions', () => {
  it.each([
    'styles',
    'theme.card',
    'getStyles()',
    'active ? activeStyles : inactiveStyles',
    'active && styles',
    'styles ?? fallbackStyles',
    'null',
    'undefined',
    'false',
    "'color: red'",
    '[styles]',
    '<Label />',
    '<><Label /></>',
  ])('preserves complete unresolved style expression %s', async (expression) => {
    const content = `const view = <div style={${expression}} />`
    const result = await analyze(content)
    const entries = result.inlineStyles?.[0]?.entries ?? []

    expect(entries).toHaveLength(1)

    expect(entries[0]).toMatchObject({
      kind: 'unresolved',
      expression,
    })

    expect(entries[0]).not.toHaveProperty('property')
    expect(readText(content, entries[0]?.location)).toBe(expression)
  })

  it('preserves TypeScript-wrapped style objects as unresolved', async () => {
    const expression = "{ color: 'red' } as const"
    const entries = await analyzeEntries(expression, 'typescriptreact')

    expect(entries).toMatchObject([{ kind: 'unresolved', expression }])

    expect(entries[0]).not.toHaveProperty('property')
  })

  it('preserves quoted style attributes as unresolved', async () => {
    const content = 'const view = <div style="color: red" />'
    const result = await analyze(content)
    const entries = result.inlineStyles?.[0]?.entries ?? []

    expect(entries).toMatchObject([{ kind: 'unresolved', expression: '"color: red"' }])

    expect(readText(content, entries[0]?.location)).toBe('"color: red"')
  })

  it('preserves shorthand style attributes as unresolved', async () => {
    const content = 'const view = <div style />'
    const result = await analyze(content)
    const entries = result.inlineStyles?.[0]?.entries ?? []

    expect(entries).toMatchObject([{ kind: 'unresolved', expression: 'style' }])

    expect(readText(content, entries[0]?.location)).toBe('style')
  })
})

describe('React inline style source locations and discovery boundaries', () => {
  it('preserves complete element, attribute, member, key and value ranges', async () => {
    const content = `const view = <div style={{ color: 'red', '--accent': '#fff' }} />`
    const result = await analyze(content)
    const [finding] = result.inlineStyles ?? []

    expect(result.inlineStyles).toHaveLength(1)

    expect(readText(content, finding?.element)).toBe(
      "<div style={{ color: 'red', '--accent': '#fff' }} />",
    )

    expect(readText(content, finding?.location)).toBe(
      "style={{ color: 'red', '--accent': '#fff' }}",
    )

    expect(
      finding?.entries.map((entry) => ({
        member: readText(content, entry.location),
        property:
          'propertyLocation' in entry ? readText(content, entry.propertyLocation) : undefined,
        value: 'valueLocation' in entry ? readText(content, entry.valueLocation) : undefined,
      })),
    ).toEqual([
      {
        member: "color: 'red'",
        property: 'color',
        value: "'red'",
      },
      {
        member: "'--accent': '#fff'",
        property: "'--accent'",
        value: "'#fff'",
      },
    ])
  })

  it('preserves exact UTF-16 property locations in multiline source', async () => {
    const content = ['const view = <div style={{', "  label: '😀', color: 'red'", '}} />'].join(
      '\r\n',
    )

    const result = await analyze(content)
    const entry = result.inlineStyles?.[0]?.entries[1]
    const start = content.indexOf('color')
    const lineStart = content.indexOf('  label')

    if (!entry || !('propertyLocation' in entry)) {
      throw new Error('Expected an authored inline style property')
    }

    expect(entry.propertyLocation).toEqual({
      uri: 'file:///Example',
      range: {
        start: {
          line: 1,
          column: start - lineStart,
          offset: start,
        },
        end: {
          line: 1,
          column: start - lineStart + 5,
          offset: start + 5,
        },
      },
    })
  })

  it('preserves inline styles across nested elements and components', async () => {
    const content = `
const view = (
  <Card style={{ padding: 8 }}>
    <span style={{ color: 'red' }} />
  </Card>
)
`

    const result = await analyze(content)
    const findings = result.inlineStyles ?? []

    expect(findings).toHaveLength(2)

    expect(findings.map(({ entries }) => entries)).toMatchObject([
      [{ kind: 'static', property: 'padding', value: 8 }],
      [{ kind: 'static', property: 'color', value: 'red' }],
    ])

    expect(findings[0]?.element).not.toEqual(findings[1]?.element)
  })

  it('preserves repeated style attributes independently', async () => {
    const content = `const view = <div style={{ color: 'red' }} style={{ color: 'blue' }} />`
    const result = await analyze(content)
    const findings = result.inlineStyles ?? []

    expect(findings).toHaveLength(2)

    expect(findings.map(({ entries }) => entries)).toMatchObject([
      [{ kind: 'static', property: 'color', value: 'red' }],
      [{ kind: 'static', property: 'color', value: 'blue' }],
    ])

    expect(findings[0]?.element).toEqual(findings[1]?.element)
    expect(findings[0]?.location).not.toEqual(findings[1]?.location)
  })

  it('preserves potential inline styling from spread-only attributes', async () => {
    const result = await analyze(`
const view = (
  <div
    STYLE="ignored"
    data-style="ignored"
    custom:style="ignored"
    {...{ style: { color: 'red' } }}
  />
)
`)

    expect(result.inlineStyles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entries: [
            expect.objectContaining({
              kind: 'unresolved',
            }),
          ],
        }),
      ]),
    )
  })

  it('does not interpret ordinary JavaScript objects as inline styles', async () => {
    const result = await analyze(`
const styles = { color: 'red', marginTop: 8 }
const view = <div />
`)

    expect(result.inlineStyles).toEqual([])
  })

  it('does not extract inline styles from comments, strings or JSX text', async () => {
    const result = await analyze(`
const markup = '<div style={{ color: "red" }} />'
// <div style={{ color: 'red' }} />
const view = <main>style="color: red"</main>
`)

    expect(result.inlineStyles).toEqual([])
  })

  it('does not represent inline style properties as embedded stylesheets', async () => {
    const result = await analyze(`
const view = <div style={{ color: 'red', '--accent': '#fff' }} />
`)

    expect(result.inlineStyles).toHaveLength(1)
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])
  })
})

describe('React malformed inline styles', () => {
  it.each(['`\\xGG`', '`\\141`'])(
    'preserves malformed template property values: %s',
    async (expression) => {
      const content = `const view = <div style={{ color: ${expression}, marginTop: 8 }} />`

      const document: SourceDocument = {
        uri: 'file:///Example.jsx',
        languageId: 'javascriptreact',
        content,
      }

      const result = await reactAdapter.analyze(document)

      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]).toMatchObject({
        code: 'react-parse-error',
        severity: 'error',
        source: 'react',
      })

      expect(result.inlineStyles).toHaveLength(1)

      const entries = result.inlineStyles?.[0]?.entries ?? []

      expect(entries).toHaveLength(2)
      expect(entries).toMatchObject([
        { kind: 'unresolved', property: 'color', expression },
        { kind: 'static', property: 'marginTop', value: 8 },
      ])

      const [entry] = entries

      if (!entry || !('propertyLocation' in entry)) {
        throw new Error('Expected an authored inline style property')
      }

      expect(entry).not.toHaveProperty('value')
      expect(readText(content, entry.location)).toBe(`color: ${expression}`)
      expect(readText(content, entry.propertyLocation)).toBe('color')
      expect(readText(content, entry.valueLocation)).toBe(expression)

      expect(entry.location.uri).toBe(document.uri)
      expect(entry.propertyLocation.uri).toBe(document.uri)
      expect(entry.valueLocation.uri).toBe(document.uri)
    },
  )

  it.each(['{}', '{   }', '{/* comment */}'])(
    'preserves empty style expressions: %s',
    async (expression) => {
      const content = `const view = <div style=${expression} />`

      const document: SourceDocument = {
        uri: 'file:///Example.jsx',
        languageId: 'javascriptreact',
        content,
      }

      const result = await reactAdapter.analyze(document)

      expect(result.status).toBe('partial')
      expect(result.diagnostics).toHaveLength(1)
      expect(result.diagnostics[0]).toMatchObject({
        code: 'react-parse-error',
        severity: 'error',
        source: 'react',
      })

      expect(result.inlineStyles).toHaveLength(1)

      const [finding] = result.inlineStyles ?? []
      const entries = finding?.entries ?? []

      expect(entries).toHaveLength(1)
      expect(entries[0]).toMatchObject({
        kind: 'unresolved',
        expression,
      })

      expect(entries[0]).not.toHaveProperty('property')
      expect(entries[0]).not.toHaveProperty('propertyLocation')
      expect(entries[0]).not.toHaveProperty('valueLocation')

      expect(readText(content, entries[0]?.location)).toBe(expression)
      expect(readText(content, finding?.location)).toBe(`style=${expression}`)
      expect(readText(content, finding?.element)).toBe(`<div style=${expression} />`)
    },
  )
})
