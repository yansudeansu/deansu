import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyzeReferences(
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

  return result.classReferences
}

async function expectStaticReferences(
  content: string,
  names: readonly string[],
  rawNames: readonly string[],
) {
  const references = await analyzeReferences(content)

  expect(references).toHaveLength(names.length)
  expect(references.every(({ kind }) => kind === 'static')).toBe(true)

  expect(references).toMatchObject(names.map((name) => ({ kind: 'static', name })))

  expect(
    references.map(({ location }) =>
      content.slice(location.range.start.offset, location.range.end.offset),
    ),
  ).toEqual(rawNames)

  expect(references.every(({ location }) => location.uri === 'file:///Example')).toBe(true)
}

describe('React static class references', () => {
  it('extracts static classes from nested elements and components', async () => {
    await expectStaticReferences(
      'const view = <Card className="card active"><span className="label" /></Card>',
      ['card', 'active', 'label'],
      ['card', 'active', 'label'],
    )
  })

  it('preserves exact source locations for individual class tokens', async () => {
    const content = 'const view = <div className="card active" />'
    const references = await analyzeReferences(content)

    expect(references).toEqual(
      ['card', 'active'].map((name) => {
        const start = content.indexOf(name)
        const end = start + name.length

        return {
          kind: 'static',
          name,
          location: {
            uri: 'file:///Example',
            range: {
              start: { line: 0, column: start, offset: start },
              end: { line: 0, column: end, offset: end },
            },
          },
        }
      }),
    )
  })

  it.each([
    ['card active', ['card', 'active'], ['card', 'active']],
    ['  card   active  ', ['card', 'active'], ['card', 'active']],
    ['card\tactive', ['card', 'active'], ['card', 'active']],
    ['card\nactive', ['card', 'active'], ['card', 'active']],
    ['card\r\nactive', ['card', 'active'], ['card', 'active']],
    ['card\ractive', ['card', 'active'], ['card', 'active']],
    ['card\factive', ['card', 'active'], ['card', 'active']],
    ['card card', ['card', 'card'], ['card', 'card']],
    ['card\u00a0active', ['card\u00a0active'], ['card\u00a0active']],
    ['card\vactive', ['card\vactive'], ['card\vactive']],
    ['😀 active', ['😀', 'active'], ['😀', 'active']],
  ] as const)(
    'preserves quoted JSX class tokens and source ranges for %j',
    async (rawValue, names, rawNames) => {
      await expectStaticReferences(`const view = <div className="${rawValue}" />`, names, rawNames)
    },
  )

  it.each([
    ['card&#32;active', ['card', 'active'], ['card', 'active']],
    ['card&#x20;active', ['card', 'active'], ['card', 'active']],
    ['card&#9;active', ['card', 'active'], ['card', 'active']],
    ['card&#10;active', ['card', 'active'], ['card', 'active']],
    ['card&#13;active', ['card', 'active'], ['card', 'active']],
    ['card&#12;active', ['card', 'active'], ['card', 'active']],
    ['caf&#233;', ['café'], ['caf&#233;']],
    ['caf&eacute;', ['café'], ['caf&eacute;']],
    ['&#99;ard', ['card'], ['&#99;ard']],
    ['ca&#114;d', ['card'], ['ca&#114;d']],
    ['car&#x64;', ['card'], ['car&#x64;']],
    ['a&amp;b', ['a&b'], ['a&amp;b']],
    ['&amp; &amp;', ['&', '&'], ['&amp;', '&amp;']],
    ['&lt;card&gt;', ['<card>'], ['&lt;card&gt;']],
    ['one&nbsp;two', ['one\u00a0two'], ['one&nbsp;two']],
    ['&#x1F680;', ['🚀'], ['&#x1F680;']],
    ['icon-&#128640;', ['icon-🚀'], ['icon-&#128640;']],
    ['&#128;', ['\u0080'], ['&#128;']],
    ['&unknown;', ['&unknown;'], ['&unknown;']],
    ['&amp', ['&amp'], ['&amp']],
    ['&NotEqualTilde;', ['&NotEqualTilde;'], ['&NotEqualTilde;']],
  ] as const)(
    'preserves Babel-compatible JSX entity mappings for %s',
    async (rawValue, names, rawNames) => {
      await expectStaticReferences(`const view = <div className="${rawValue}" />`, names, rawNames)
    },
  )

  it('does not interpret JavaScript escapes in quoted JSX attributes', async () => {
    const raw = String.raw`card\u0020active`

    await expectStaticReferences(`const view = <div className="${raw}" />`, [raw], [raw])
  })

  it('extracts single-quoted JSX class values', async () => {
    await expectStaticReferences(
      "const view = <div className='card active' />",
      ['card', 'active'],
      ['card', 'active'],
    )
  })

  it('extracts static JavaScript string expressions', async () => {
    await expectStaticReferences(
      `const view = <div className={'card active'} />`,
      ['card', 'active'],
      ['card', 'active'],
    )
  })

  it('extracts static template literal expressions', async () => {
    await expectStaticReferences(
      'const view = <div className={`card active`} />',
      ['card', 'active'],
      ['card', 'active'],
    )
  })

  it('does not decode JSX entities inside JavaScript string expressions', async () => {
    await expectStaticReferences(
      `const view = <div className={'card&#32;active &amp;'} />`,
      ['card&#32;active', '&amp;'],
      ['card&#32;active', '&amp;'],
    )
  })

  it.each([
    [String.raw`card\tactive`, ['card', 'active'], ['card', 'active']],
    [String.raw`card\nactive`, ['card', 'active'], ['card', 'active']],
    [String.raw`card\ractive`, ['card', 'active'], ['card', 'active']],
    [String.raw`card\factive`, ['card', 'active'], ['card', 'active']],
    [String.raw`card\x20active`, ['card', 'active'], ['card', 'active']],
    [String.raw`card\u0020active`, ['card', 'active'], ['card', 'active']],
    [String.raw`card\u{20}active`, ['card', 'active'], ['card', 'active']],
    [String.raw`\x63ard`, ['card'], [String.raw`\x63ard`]],
    [String.raw`ca\u0072d`, ['card'], [String.raw`ca\u0072d`]],
    [String.raw`car\u{64}`, ['card'], [String.raw`car\u{64}`]],
    [String.raw`caf\u00e9`, ['café'], [String.raw`caf\u00e9`]],
    [String.raw`icon-\u{1F680}`, ['icon-🚀'], [String.raw`icon-\u{1F680}`]],
    [String.raw`\uD83D\uDE80`, ['🚀'], [String.raw`\uD83D\uDE80`]],
    [String.raw`a\vb`, ['a\vb'], [String.raw`a\vb`]],
    [String.raw`a\bb`, ['a\bb'], [String.raw`a\bb`]],
    [String.raw`a\0b`, ['a\0b'], [String.raw`a\0b`]],
    [String.raw`a\\b`, ['a\\b'], [String.raw`a\\b`]],
    [String.raw`a\qb`, ['aqb'], [String.raw`a\qb`]],
    [String.raw`a\u00a0b`, ['a\u00a0b'], [String.raw`a\u00a0b`]],
  ] as const)(
    'preserves JavaScript string escape mappings for %s',
    async (rawValue, names, rawNames) => {
      await expectStaticReferences(
        `const view = <div className={'${rawValue}'} />`,
        names,
        rawNames,
      )
    },
  )

  it.each(['\n', '\r\n', '\r', '\u2028', '\u2029'])(
    'preserves tokens spanning JavaScript line continuations for %j',
    async (lineEnding) => {
      const raw = `ca\\${lineEnding}rd`

      await expectStaticReferences(
        `const view = <div className={'${raw} active'} />`,
        ['card', 'active'],
        [raw, 'active'],
      )
    },
  )

  it.each(['\n', '\r\n', '\r'])(
    'preserves original multiline template literal ranges for %j',
    async (lineEnding) => {
      const raw = `card${lineEnding}active`
      const content = 'const view = <div className={`' + raw + '`} />'
      const references = await analyzeReferences(content)

      expect(references).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'static', name: 'active' },
      ])

      expect(
        references.map(({ location }) =>
          content.slice(location.range.start.offset, location.range.end.offset),
        ),
      ).toEqual(['card', 'active'])

      const start = content.indexOf('active')

      expect(references[1]?.location.range).toEqual({
        start: { line: 1, column: 0, offset: start },
        end: { line: 1, column: 6, offset: start + 6 },
      })
    },
  )

  it('preserves escaped class tokens inside template literals', async () => {
    const raw = String.raw`ca\u0072d\x20active`

    await expectStaticReferences(
      'const view = <div className={`' + raw + '`} />',
      ['card', 'active'],
      [String.raw`ca\u0072d`, 'active'],
    )
  })

  it('preserves UTF-16 offsets after decoded astral entities', async () => {
    const content = 'const view = <div className="&#x1F680; active" />'
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'static', name: '🚀' },
      { kind: 'static', name: 'active' },
    ])

    const start = content.indexOf('active')

    expect(references[1]?.location.range).toEqual({
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: start + 6, offset: start + 6 },
    })
  })

  it('preserves distinct locations for repeated class occurrences', async () => {
    const content = 'const view = <div className="card card"><span className="card" /></div>'
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'card' },
    ])

    expect(new Set(references.map(({ location }) => location.range.start.offset)).size).toBe(3)
  })

  it('preserves duplicate authored className attributes', async () => {
    await expectStaticReferences(
      'const view = <div className="first" className="second" />',
      ['first', 'second'],
      ['first', 'second'],
    )
  })

  it('ignores empty and whitespace-only class values', async () => {
    const content = [
      'const view = <>',
      '<div className="" />',
      '<div className="   " />',
      "<div className={''} />",
      '<div className={``} />',
      '</>',
    ].join('\n')

    expect(await analyzeReferences(content)).toEqual([])
  })

  it('ignores unrelated attributes and spread attributes', async () => {
    const content = `
const view = (
  <div
    class="ignored"
    CLASSNAME="ignored"
    id="ignored"
    data-class="ignored"
    custom:className="ignored"
    {...{ className: 'ignored' }}
  />
)
`

    expect(await analyzeReferences(content)).toEqual([])
  })

  it('does not extract classes from comments, strings or JSX text', async () => {
    const content = `
const markup = '<div className="ignored" />'
// <div className="ignored" />
const view = (
  <main>
    {/* <div className="ignored" /> */}
    className="ignored"
    <span className="visible" />
  </main>
)
`

    await expectStaticReferences(content, ['visible'], ['visible'])
  })
})

describe('React possible class references', () => {
  it('extracts possible classes from both conditional branches', async () => {
    const content = `const view = <div className={active ? 'card active' : 'card inactive'} />`
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'inactive' },
    ])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['card', 'active', 'card', 'inactive'])
  })

  it('does not extract classes from conditional tests', async () => {
    const references = await analyzeReferences(
      `const view = <div className={'condition' ? 'active' : 'inactive'} />`,
    )

    expect(references).toMatchObject([
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it('does not evaluate constant conditional expressions', async () => {
    const references = await analyzeReferences(
      `const view = <div className={true ? 'active' : 'inactive'} />`,
    )

    expect(references).toMatchObject([
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it('preserves nested conditional alternatives in authored order', async () => {
    const references = await analyzeReferences(
      `const view = <div className={active ? (selected ? 'selected' : 'active') : 'inactive'} />`,
    )

    expect(references).toMatchObject([
      { kind: 'possible', name: 'selected' },
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it('preserves unresolved conditional branches alongside possible classes', async () => {
    const content = `const view = <div className={active ? 'card' : styles.content} />`
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'unresolved', expression: 'styles.content' },
    ])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['card', 'styles.content'])
  })

  it('preserves unresolved expressions in both conditional branches', async () => {
    const references = await analyzeReferences(
      'const view = <div className={active ? styles.active : getClass()} />',
    )

    expect(references).toMatchObject([
      { kind: 'unresolved', expression: 'styles.active' },
      { kind: 'unresolved', expression: 'getClass()' },
    ])
  })

  it('ignores empty conditional branches without losing possible classes', async () => {
    const references = await analyzeReferences(
      `const view = <div className={active ? 'card' : ''} />`,
    )

    expect(references).toMatchObject([{ kind: 'possible', name: 'card' }])
  })

  it('preserves decoded source mappings for possible class tokens', async () => {
    const content = String.raw`const view = <div className={active ? 'ca\u0072d' : 'inact\x69ve'} />`
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'inactive' },
    ])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual([String.raw`ca\u0072d`, String.raw`inact\x69ve`])
  })

  it('extracts possible classes from conditional template literals', async () => {
    const content = 'const view = <div className={active ? `card active` : `card inactive`} />'
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it('preserves the left operand of logical AND as unresolved', async () => {
    const content = `const view = <div className={active && 'card active'} />`
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([
      { kind: 'unresolved', expression: 'active' },
      { kind: 'possible', name: 'card' },
      { kind: 'possible', name: 'active' },
    ])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['active', 'card', 'active'])
  })

  it('does not evaluate literal logical AND operands', async () => {
    const references = await analyzeReferences(`const view = <div className={false && 'card'} />`)

    expect(references).toMatchObject([
      { kind: 'unresolved', expression: 'false' },
      { kind: 'possible', name: 'card' },
    ])
  })

  it.each(['||', '??'])(
    'preserves possible class alternatives for logical %s',
    async (operator) => {
      const references = await analyzeReferences(
        `const view = <div className={'first' ${operator} 'fallback'} />`,
      )

      expect(references).toMatchObject([
        { kind: 'possible', name: 'first' },
        { kind: 'possible', name: 'fallback' },
      ])
    },
  )

  it.each(['||', '??'])(
    'preserves unresolved operands and possible fallbacks for logical %s',
    async (operator) => {
      const references = await analyzeReferences(
        `const view = <div className={styles.card ${operator} 'fallback'} />`,
      )

      expect(references).toMatchObject([
        { kind: 'unresolved', expression: 'styles.card' },
        { kind: 'possible', name: 'fallback' },
      ])
    },
  )

  it('preserves nested logical and conditional expressions', async () => {
    const references = await analyzeReferences(
      `const view = <div className={enabled && (active ? 'active' : 'inactive')} />`,
    )

    expect(references).toMatchObject([
      { kind: 'unresolved', expression: 'enabled' },
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it('preserves static and possible findings independently', async () => {
    const references = await analyzeReferences(
      `const view = <main className="page"><div className={active ? 'active' : 'inactive'} /></main>`,
    )

    expect(references).toMatchObject([
      { kind: 'static', name: 'page' },
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })
})

describe('React TypeScript class expressions', () => {
  it.each([
    "'card' as string",
    "'card' as const",
    "'card' satisfies string",
    "'card'!",
    "('card' as string)!",
  ])('preserves static classes through %s', async (expression) => {
    const content = `const view = <div className={${expression}} />`
    const references = await analyzeReferences(content, 'typescriptreact')

    expect(references).toMatchObject([{ kind: 'static', name: 'card' }])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['card'])
  })

  it('preserves possible classes through TypeScript wrappers', async () => {
    const content = `const view = <div className={(active ? 'active' : 'inactive') as string} />`
    const references = await analyzeReferences(content, 'typescriptreact')

    expect(references).toMatchObject([
      { kind: 'possible', name: 'active' },
      { kind: 'possible', name: 'inactive' },
    ])
  })

  it('preserves unresolved expressions through TypeScript wrappers', async () => {
    const content = 'const view = <div className={styles.card as string} />'
    const references = await analyzeReferences(content, 'typescriptreact')

    expect(references).toMatchObject([{ kind: 'unresolved', expression: 'styles.card' }])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['styles.card'])
  })
})

describe('React composed class expressions', () => {
  it.each([
    ["'card-' + 'active'", [['static', 'card-active']]],
    [
      "'card ' + 'active'",
      [
        ['static', 'card'],
        ['static', 'active'],
      ],
    ],
    [
      "'card ' + suffix",
      [
        ['static', 'card'],
        ['unresolved', 'suffix'],
      ],
    ],
    ["'card-' + suffix", [['unresolved', 'suffix']]],
    [
      "prefix + ' active'",
      [
        ['unresolved', 'prefix'],
        ['static', 'active'],
      ],
    ],
    ["prefix + 'active'", [['unresolved', 'prefix']]],
    [
      "'card-' + variant + ' active'",
      [
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    [
      "'card ' + (variant + ' active')",
      [
        ['static', 'card'],
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    [
      "'card ' + (first + second)",
      [
        ['static', 'card'],
        ['unresolved', 'first + second'],
      ],
    ],
    ['first + second', [['unresolved', 'first + second']]],
    ['1 + 2', [['unresolved', '1 + 2']]],
    [
      "1 + 2 + ' card'",
      [
        ['unresolved', '1 + 2'],
        ['static', 'card'],
      ],
    ],
    ["'card' - 'active'", [['unresolved', "'card' - 'active'"]]],
    [
      '`card ${variant} active`',
      [
        ['static', 'card'],
        ['unresolved', 'variant'],
        ['static', 'active'],
      ],
    ],
    ['`card-${variant}`', [['unresolved', 'variant']]],
    ["`card-${'active'}`", [['static', 'card-active']]],
    ["`card${'-' + 'active'}`", [['static', 'card-active']]],
    [
      '`${first}${second}`',
      [
        ['unresolved', 'first'],
        ['unresolved', 'second'],
      ],
    ],
    [
      '`${first}middle${second}`',
      [
        ['unresolved', 'first'],
        ['unresolved', 'second'],
      ],
    ],
    [
      '`card ${getVariant()} active`',
      [
        ['static', 'card'],
        ['unresolved', 'getVariant()'],
        ['static', 'active'],
      ],
    ],
    [
      '`card ${42} active`',
      [
        ['static', 'card'],
        ['unresolved', '42'],
        ['static', 'active'],
      ],
    ],
    [
      "selected ? 'card-' + 'active' : `card ${variant}`",
      [
        ['possible', 'card-active'],
        ['possible', 'card'],
        ['unresolved', 'variant'],
      ],
    ],
    [
      "enabled && ('card-' + 'active')",
      [
        ['unresolved', 'enabled'],
        ['possible', 'card-active'],
      ],
    ],
    ["'' + ''", []],
    ["`card${''}`", [['static', 'card']]],
  ])('analyzes string composition in %s', async (expression, expected) => {
    const references = await analyzeReferences(`const view = <div className={${expression}} />`)

    expect(
      references.map((reference) => [
        reference.kind,
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      ]),
    ).toEqual(expected)
  })

  it('preserves authored ranges spanning composed string fragments', async () => {
    const content = `const view = <div className={'card-' + 'active'} />`
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([{ kind: 'static', name: 'card-active' }])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(["card-' + 'active"])
  })

  it('preserves decoded escapes across composed string fragments', async () => {
    const content = String.raw`const view = <div className={'c\u0061' + 'rd'} />`
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([{ kind: 'static', name: 'card' }])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual([String.raw`c\u0061' + 'rd`])
  })

  it('preserves authored ranges around unresolved substitutions', async () => {
    const content = 'const view = <div className={`card ${variant} active`} />'
    const references = await analyzeReferences(content)

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['card', 'variant', 'active'])
  })

  it('preserves string composition through TypeScript wrappers', async () => {
    const references = await analyzeReferences(
      `const view = <div className={('card-' as string) + ('active'!)} />`,
      'typescriptreact',
    )

    expect(references).toMatchObject([{ kind: 'static', name: 'card-active' }])
  })

  it('preserves unresolved evidence beyond the composition depth limit', async () => {
    const expression = "'card-'" + ' as string'.repeat(65)
    const content = `const view = <div className={(${expression}) + 'active'} />`
    const references = await analyzeReferences(content, 'typescriptreact')

    expect(references).toHaveLength(1)
    expect(references[0]).toMatchObject({ kind: 'unresolved' })
  })

  it('preserves component ownership for composed class references', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example',
      languageId: 'javascriptreact',
      content: 'const Card = () => <section className={`card ${variant} active`} />',
    }

    const result = await reactAdapter.analyze(document)
    const component = result.componentDeclarations?.[0]?.location

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.componentDeclarations).toHaveLength(1)
    expect(component).toBeDefined()

    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card', component },
      { kind: 'unresolved', expression: 'variant', component },
      { kind: 'static', name: 'active', component },
    ])
  })
})

describe('React unresolved class references', () => {
  it.each([
    'className',
    'styles.card',
    "styles['card']",
    'styles?.card',
    "clsx('card', active && 'active')",
    "classNames('card', { active })",
    "['card', 'active']",
    '{ card: true }',
    'getClassName()',
    'true',
    'false',
    'null',
    'undefined',
    '42',
    '() => "card"',
    '(first, second)',
  ])('preserves unsupported expressions without evaluating %s', async (expression) => {
    const content = `const view = <div className={${expression}} />`
    const references = await analyzeReferences(content)

    // Babel excludes surrounding parentheses from the sequence expression.
    const expected = expression === '(first, second)' ? 'first, second' : expression

    expect(references).toHaveLength(1)

    expect(references[0]).toMatchObject({
      kind: 'unresolved',
      expression: expected,
    })

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual([expected])
  })

  it('does not resolve identifiers from surrounding declarations', async () => {
    const references = await analyzeReferences(`
const classes = 'card active'
const view = <div className={classes} />
`)

    expect(references).toMatchObject([{ kind: 'unresolved', expression: 'classes' }])
  })

  it('preserves shorthand className attributes as unresolved', async () => {
    const content = 'const view = <div className />'
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([{ kind: 'unresolved', expression: 'className' }])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['className'])
  })

  it('preserves JSX-valued class expressions as unresolved', async () => {
    const content = 'const view = <div className={<Label />} />'
    const references = await analyzeReferences(content)

    expect(references).toMatchObject([{ kind: 'unresolved', expression: '<Label />' }])

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(['<Label />'])
  })

  it('preserves unresolved expressions with exact multiline source ranges', async () => {
    const content = ['const view = <div className={', '  styles.card', '} />'].join('\r\n')

    const references = await analyzeReferences(content)
    const start = content.indexOf('styles.card')
    const end = start + 'styles.card'.length

    expect(references).toEqual([
      {
        kind: 'unresolved',
        expression: 'styles.card',
        location: {
          uri: 'file:///Example',
          range: {
            start: { line: 1, column: 2, offset: start },
            end: { line: 1, column: 13, offset: end },
          },
        },
      },
    ])
  })

  it('preserves deeply nested expressions beyond the analysis depth limit', async () => {
    const expression = "'card'" + ' as string'.repeat(65)
    const content = `const view = <div className={${expression}} />`
    const references = await analyzeReferences(content, 'typescriptreact')

    expect(references).toHaveLength(1)

    expect(references[0]).toMatchObject({
      kind: 'unresolved',
      expression: "'card' as string",
    })

    expect(
      references.map(({ location }) =>
        content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(["'card' as string"])
  })
})

describe('React direct JSX class attribute values', () => {
  it.each(['<Label />', '<><Label /></>'])(
    'preserves direct JSX attribute value %s as unresolved',
    async (value) => {
      const content = `const view = <div className=${value} />`
      const references = await analyzeReferences(content)

      expect(references).toHaveLength(1)

      expect(references[0]).toMatchObject({
        kind: 'unresolved',
        expression: value,
      })

      expect(
        references.map(({ location }) =>
          content.slice(location.range.start.offset, location.range.end.offset),
        ),
      ).toEqual([value])
    },
  )

  it('preserves component ownership for shorthand class attributes', async () => {
    const content = 'const Card = () => <section className />'

    const document: SourceDocument = {
      uri: 'file:///Example',
      languageId: 'javascriptreact',
      content,
    }

    const result = await reactAdapter.analyze(document)

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.componentDeclarations).toHaveLength(1)
    expect(result.classReferences).toHaveLength(1)

    const component = result.componentDeclarations?.[0]?.location

    expect(component).toBeDefined()

    expect(result.classReferences[0]).toMatchObject({
      kind: 'unresolved',
      expression: 'className',
      component,
    })
  })
})

describe('React malformed class expressions', () => {
  it.each([
    ['{}', '{}'],
    ['{   }', '{   }'],
    ['{/* comment */}', '{/* comment */}'],
    [String.raw`{'\141ctive'}`, String.raw`'\141ctive'`],
    [String.raw`{'card\8'}`, String.raw`'card\8'`],
    [String.raw`{'card\xGG'}`, String.raw`'card\xGG'`],
    [String.raw`{'card\uGGGG'}`, String.raw`'card\uGGGG'`],
    ['{`card\\xGG`}', '`card\\xGG`'],
    ['{`\\141ctive`}', '`\\141ctive`'],
  ])(
    'preserves recoverable malformed class expressions: %s',
    async (attributeValue, expression) => {
      const content = [
        'const view = <>',
        `<div className=${attributeValue} />`,
        '<span className="valid" />',
        '</>',
      ].join('\n')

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

      expect(result.classReferences).toHaveLength(2)
      expect(result.classReferences).toMatchObject([
        { kind: 'unresolved', expression },
        { kind: 'static', name: 'valid' },
      ])

      expect(
        result.classReferences.map(({ location }) =>
          content.slice(location.range.start.offset, location.range.end.offset),
        ),
      ).toEqual([expression, 'valid'])

      expect(result.classReferences.every(({ location }) => location.uri === document.uri)).toBe(
        true,
      )
    },
  )
})
