import { describe, expect, it } from 'vitest'
import { parseCssDocument } from '../src/parser.js'

function parse(content: string) {
  return parseCssDocument({
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  })
}

describe('implicit CSS nesting parser', () => {
  it.each([
    '.label',
    '#label',
    'button',
    'button:hover',
    '[data-active]',
    ':hover',
    ':is(.label, .icon)',
    ':where(.label)',
    '*',
    '> button',
    '>button',
    '+ button',
    '+button',
    '~ button',
    '~button',
    '& .label',
    '&.active',
    '--example.active',
    '[data-value="{;}"]',
  ])('parses nested selector %s without rewriting it', (selector) => {
    const content = `.card { ${selector} { color: red; } }`
    const result = parse(content)

    expect(result.diagnostics).toEqual([])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    const child = parent.block.children.first

    if (child?.type !== 'Rule') {
      throw new Error('Expected nested rule')
    }

    expect(child.prelude.type).toBe('SelectorList')
    expect(child.prelude.loc?.start.offset).toBe(8)
    expect(child.prelude.loc?.end.offset).toBe(8 + selector.length)
    expect(content.slice(child.prelude.loc?.start.offset, child.prelude.loc?.end.offset)).toBe(
      selector,
    )

    expect(child.block.children.first).toMatchObject({
      type: 'Declaration',
      property: 'color',
    })
  })

  it('preserves declaration ordering around nested rules', () => {
    const result = parse(`
      .card {
        color: red;
        .label { color: blue; }
        padding: 1rem;
        button { display: block; }
        margin: 0;
      }
    `)

    expect(result.diagnostics).toEqual([])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    expect(Array.from(parent.block.children, (node) => node.type)).toEqual([
      'Declaration',
      'Rule',
      'Declaration',
      'Rule',
      'Declaration',
    ])
  })

  it('recovers malformed declarations before nested rules', () => {
    const result = parse(`
      .card {
        color red;
        .label { color: blue; }
        height: 1px;
      }
    `)

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-syntax-error',
        message: 'Colon is expected',
      },
    ])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    expect(Array.from(parent.block.children, (node) => node.type)).toEqual([
      'Raw',
      'Rule',
      'Declaration',
    ])

    expect(parent.block.children.last).toMatchObject({
      type: 'Declaration',
      property: 'height',
    })
  })
})

describe('implicit nesting declaration compatibility', () => {
  it.each([
    '--theme: { color: red; };',
    '--theme /* comment */: { color: red; };',
    '--theme: var(--fallback);',
    'unknown-property: value;',
    '*zoom: 1;',
    '+width: 100px;',
    'content: "{;}";',
  ])('preserves declaration %s', (declaration) => {
    const result = parse(`.card { ${declaration} .label { color: blue; } }`)

    expect(result.diagnostics).toEqual([])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    expect(Array.from(parent.block.children, (node) => node.type)).toEqual(['Declaration', 'Rule'])
  })

  it('preserves escaped custom property classification', () => {
    const result = parse(String.raw`.card { \2d-theme: { color: red; }; .label { color: blue; } }`)

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    expect(Array.from(parent.block.children, (node) => node.type)).toEqual(['Declaration', 'Rule'])

    expect(parent.block.children.first).toMatchObject({
      type: 'Declaration',
      property: String.raw`\2d-theme`,
    })
  })
})

describe('implicit nesting at-rule compatibility', () => {
  it.each([
    '@media (min-width: 600px)',
    '@supports (display: grid)',
    '@container (min-width: 300px)',
    '@scope (.container)',
    '@layer components',
    '@starting-style',
  ])('parses nested rules inside %s', (atrule) => {
    const result = parse(`
      .card {
        ${atrule} {
          color: red;
          .label { color: blue; }
          padding: 1rem;
        }
      }
    `)

    expect(result.diagnostics).toEqual([])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    const group = parent.block.children.first

    if (group?.type !== 'Atrule' || !group.block) {
      throw new Error('Expected grouping at-rule')
    }

    expect(Array.from(group.block.children, (node) => node.type)).toEqual([
      'Declaration',
      'Rule',
      'Declaration',
    ])
  })

  it('preserves descriptor blocks and restores nesting context', () => {
    const result = parse(`
      .card {
        @font-face {
          font-family: Example;
          src: url(example.woff2);
        }

        .label { color: red; }
      }
    `)

    expect(result.diagnostics).toEqual([])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    const descriptor = parent.block.children.first

    if (descriptor?.type !== 'Atrule' || !descriptor.block) {
      throw new Error('Expected descriptor block')
    }

    expect(Array.from(descriptor.block.children, (node) => node.type)).toEqual([
      'Declaration',
      'Declaration',
    ])

    expect(parent.block.children.last?.type).toBe('Rule')
  })
})

describe('implicit nesting source locations', () => {
  it('preserves UTF-16 offsets and CRLF line endings', () => {
    const selector = '.etikett-åäö'
    const content = `/* 😀 */\r\n.card {\r\n  ${selector} {\r\n    color: red;\r\n  }\r\n}`
    const result = parse(content)

    expect(result.diagnostics).toEqual([])

    const parent = result.stylesheet?.children.first

    if (parent?.type !== 'Rule') {
      throw new Error('Expected parent rule')
    }

    const child = parent.block.children.first

    if (child?.type !== 'Rule') {
      throw new Error('Expected nested rule')
    }

    const start = content.indexOf(selector)

    expect(child.prelude.loc?.start).toEqual({
      offset: start,
      line: 3,
      column: 3,
    })

    expect(child.prelude.loc?.end).toEqual({
      offset: start + selector.length,
      line: 3,
      column: 3 + selector.length,
    })

    expect(content.slice(child.prelude.loc?.start.offset, child.prelude.loc?.end.offset)).toBe(
      selector,
    )
  })
})
