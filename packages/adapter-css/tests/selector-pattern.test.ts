import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'

import { extractSelectorPattern } from '../src/selector-pattern.js'

function pattern(selector: string, parents?: Parameters<typeof extractSelectorPattern>[2]) {
  const node = parse(selector, { context: 'selector' })

  if (node.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  return extractSelectorPattern(node, undefined, parents)
}

describe('extractSelectorPattern', () => {
  it.each([
    ['*', { kind: 'universal' }],
    ['body', { kind: 'type', name: 'body' }],
    ['p', { kind: 'type', name: 'p' }],
    ['.status-message', { kind: 'class', name: 'status-message' }],
    ['#example', { kind: 'id', name: 'example' }],
    [':root', { kind: 'root' }],
    [':ROOT', { kind: 'root' }],
  ] as const)('normalizes %s', (selector, test) => {
    expect(pattern(selector)).toEqual([
      {
        combinator: null,
        tests: [test],
      },
    ])
  })

  it.each(['.title', '& .title'])('normalizes nested descendant selector %s', (selector) => {
    const parent = pattern('.card')

    expect(pattern(selector, [parent])).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'functional', name: 'is', selectors: [parent] }],
      },
      {
        combinator: 'descendant',
        tests: [{ kind: 'class', name: 'title' }],
      },
    ])
  })

  it.each([
    ['>', 'child'],
    ['+', 'adjacent-sibling'],
    ['~', 'subsequent-sibling'],
  ] as const)('normalizes explicit and implicit nested relationship %s', (symbol, combinator) => {
    const parent = pattern('.card')
    const expected = [
      {
        combinator: null,
        tests: [{ kind: 'functional', name: 'is', selectors: [parent] }],
      },
      {
        combinator,
        tests: [{ kind: 'class', name: 'title' }],
      },
    ]

    expect(pattern(`& ${symbol} .title`, [parent])).toEqual(expected)
    expect(pattern(`${symbol} .title`, [parent])).toEqual(expected)
  })

  it('preserves enclosing selector alternatives in a compound', () => {
    const parents = [pattern('.card'), pattern('#featured')]

    expect(pattern('&.active', parents)).toEqual([
      {
        combinator: null,
        tests: [
          { kind: 'functional', name: 'is', selectors: parents },
          { kind: 'class', name: 'active' },
        ],
      },
    ])
  })

  it('preserves reversed nesting relationships', () => {
    const parent = pattern('.card')

    expect(pattern('.theme &', [parent])).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'theme' }],
      },
      {
        combinator: 'descendant',
        tests: [{ kind: 'functional', name: 'is', selectors: [parent] }],
      },
    ])
  })

  it('preserves multiple explicit nesting constraints', () => {
    const parent = pattern('.card')
    const test = { kind: 'functional', name: 'is', selectors: [parent] }

    expect(pattern('& + &', [parent])).toEqual([
      { combinator: null, tests: [test] },
      { combinator: 'adjacent-sibling', tests: [test] },
    ])
  })

  it('preserves explicit nesting inside functional selectors', () => {
    const parent = pattern('.card')

    expect(pattern(':is(&, .panel)', [parent])).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'functional',
            name: 'is',
            selectors: [
              [
                {
                  combinator: null,
                  tests: [{ kind: 'functional', name: 'is', selectors: [parent] }],
                },
              ],
              [
                {
                  combinator: null,
                  tests: [{ kind: 'class', name: 'panel' }],
                },
              ],
            ],
          },
        ],
      },
    ])
  })

  it('preserves multiple nesting levels', () => {
    const parent = pattern('.card')
    const nested = pattern('.body', [parent])

    expect(pattern('& > .title', [nested])).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'functional', name: 'is', selectors: [nested] }],
      },
      {
        combinator: 'child',
        tests: [{ kind: 'class', name: 'title' }],
      },
    ])
  })

  it('rejects incomplete enclosing selector patterns', () => {
    expect(pattern('& .title', [])).toBeUndefined()
    expect(pattern('& .title', [undefined])).toBeUndefined()
    expect(pattern('& .title', [pattern('.card'), undefined])).toBeUndefined()
  })

  it('rejects unsupported nested selector constraints', () => {
    expect(pattern('&:focus', [pattern('.card')])).toBeUndefined()
    expect(pattern('&::before', [pattern('.card')])).toBeUndefined()
  })

  it('bounds recursive nesting depth', () => {
    let parent = pattern('.card')

    for (let depth = 0; depth < 32; depth += 1) {
      parent = pattern('&', [parent])
      expect(parent).toBeDefined()
    }

    expect(pattern('&', [parent])).toBeUndefined()
  })

  it('bounds repeated enclosing selector expansion', () => {
    let parent = pattern('.card')

    for (let depth = 0; depth < 20 && parent !== undefined; depth += 1) {
      parent = pattern('&&', [parent])
    }

    expect(parent).toBeUndefined()
  })

  it('preserves type and class constraints on the same element', () => {
    expect(pattern('p.status-message')).toEqual([
      {
        combinator: null,
        tests: [
          { kind: 'type', name: 'p' },
          { kind: 'class', name: 'status-message' },
        ],
      },
    ])
  })

  it('preserves multiple class constraints', () => {
    expect(pattern('.button.primary')).toEqual([
      {
        combinator: null,
        tests: [
          { kind: 'class', name: 'button' },
          { kind: 'class', name: 'primary' },
        ],
      },
    ])
  })

  it('preserves descendant relationships', () => {
    expect(pattern('.settings-card p')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'settings-card' }],
      },
      {
        combinator: 'descendant',
        tests: [{ kind: 'type', name: 'p' }],
      },
    ])
  })

  it('preserves direct child relationships', () => {
    expect(pattern('.settings-card > p')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'settings-card' }],
      },
      {
        combinator: 'child',
        tests: [{ kind: 'type', name: 'p' }],
      },
    ])
  })

  it.each([
    ['+', 'adjacent-sibling'],
    ['~', 'subsequent-sibling'],
  ] as const)('preserves sibling relationship %s', (symbol, combinator) => {
    expect(pattern(`h2 ${symbol} p`)).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'type', name: 'h2' }],
      },
      {
        combinator,
        tests: [{ kind: 'type', name: 'p' }],
      },
    ])
  })

  it('preserves mixed sibling and ancestor relationships', () => {
    expect(pattern('main > h2 + section ~ article p')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'type', name: 'main' }],
      },
      {
        combinator: 'child',
        tests: [{ kind: 'type', name: 'h2' }],
      },
      {
        combinator: 'adjacent-sibling',
        tests: [{ kind: 'type', name: 'section' }],
      },
      {
        combinator: 'subsequent-sibling',
        tests: [{ kind: 'type', name: 'article' }],
      },
      {
        combinator: 'descendant',
        tests: [{ kind: 'type', name: 'p' }],
      },
    ])
  })

  it('preserves mixed relationships in source order', () => {
    expect(pattern('body .settings-card > p.status-message')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'type', name: 'body' }],
      },
      {
        combinator: 'descendant',
        tests: [{ kind: 'class', name: 'settings-card' }],
      },
      {
        combinator: 'child',
        tests: [
          { kind: 'type', name: 'p' },
          { kind: 'class', name: 'status-message' },
        ],
      },
    ])
  })

  it('preserves runtime-dependent hover constraints', () => {
    expect(pattern('.button.primary:hover')).toEqual([
      {
        combinator: null,
        tests: [
          { kind: 'class', name: 'button' },
          { kind: 'class', name: 'primary' },
          { kind: 'hover' },
        ],
      },
    ])
  })

  it('decodes escaped CSS identifiers', () => {
    expect(pattern('.status\\-message')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'status-message' }],
      },
    ])
  })

  it.each([
    '.card:has(p)',
    '.button::before',
    '[*|href]',
    '[|href]',
    '[svg|href]',
    '[data-value="example" x]',
    '.button:focus',
    'svg|a',
    '&:hover',
  ])('does not partially normalize unsupported selector %s', (selector) => {
    expect(pattern(selector)).toBeUndefined()
  })

  it.each(['is', 'where', 'not'] as const)('normalizes functional selector %s', (name) => {
    expect(pattern(`:${name}(.card, .panel)`)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'functional',
            name,
            selectors: [
              [
                {
                  combinator: null,
                  tests: [{ kind: 'class', name: 'card' }],
                },
              ],
              [
                {
                  combinator: null,
                  tests: [{ kind: 'class', name: 'panel' }],
                },
              ],
            ],
          },
        ],
      },
    ])
  })

  it('preserves complex selector arguments', () => {
    expect(pattern(':is(main > p, h2 + p)')).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'functional',
            name: 'is',
            selectors: [
              [
                {
                  combinator: null,
                  tests: [{ kind: 'type', name: 'main' }],
                },
                {
                  combinator: 'child',
                  tests: [{ kind: 'type', name: 'p' }],
                },
              ],
              [
                {
                  combinator: null,
                  tests: [{ kind: 'type', name: 'h2' }],
                },
                {
                  combinator: 'adjacent-sibling',
                  tests: [{ kind: 'type', name: 'p' }],
                },
              ],
            ],
          },
        ],
      },
    ])
  })

  it('preserves nested functional constraints', () => {
    expect(pattern('.card:not(:is(.disabled))')).toEqual([
      {
        combinator: null,
        tests: [
          { kind: 'class', name: 'card' },
          {
            kind: 'functional',
            name: 'not',
            selectors: [
              [
                {
                  combinator: null,
                  tests: [
                    {
                      kind: 'functional',
                      name: 'is',
                      selectors: [
                        [
                          {
                            combinator: null,
                            tests: [{ kind: 'class', name: 'disabled' }],
                          },
                        ],
                      ],
                    },
                  ],
                },
              ],
            ],
          },
        ],
      },
    ])
  })

  it.each([
    ':is(.card, :focus)',
    ':where(.card, :has(p))',
    ':not(.card, :focus)',
    ':not(:is(.card, :focus))',
    ':is(.card, ::before)',
  ])('preserves uncertainty for unsupported arguments in %s', (selector) => {
    expect(pattern(selector)).toBeUndefined()
  })

  it('normalizes functional names case-insensitively', () => {
    expect(pattern(':IS(.card)')).toEqual(pattern(':is(.card)'))
  })

  it('rejects excessively nested functional selectors', () => {
    const selector = ':not('.repeat(40) + '.card' + ')'.repeat(40)

    expect(pattern(selector)).toBeUndefined()
  })

  it('normalizes attribute presence constraints', () => {
    expect(pattern('input[disabled]')).toEqual([
      {
        combinator: null,
        tests: [
          { kind: 'type', name: 'input' },
          { kind: 'attribute', name: 'disabled', operator: null },
        ],
      },
    ])
  })

  it.each([
    ['[type=text]', 'type', '=', 'text'],
    ['[type="text"]', 'type', '=', 'text'],
    ['[data-value=""]', 'data-value', '=', ''],
    ['[class~="button"]', 'class', '~=', 'button'],
    ['[lang|="en"]', 'lang', '|=', 'en'],
    ['[href^="https:"]', 'href', '^=', 'https:'],
    ['[href$=".pdf"]', 'href', '$=', '.pdf'],
    ['[href*="example"]', 'href', '*=', 'example'],
    ['[data\\-state="active"]', 'data-state', '=', 'active'],
    ['[data-value="a\\62 c"]', 'data-value', '=', 'abc'],
    ['[data-value=a\\62 c]', 'data-value', '=', 'abc'],
  ] as const)('normalizes attribute comparison %s', (selector, name, operator, value) => {
    expect(pattern(selector)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'attribute',
            name,
            operator,
            value,
            caseSensitivity: 'default',
          },
        ],
      },
    ])
  })

  it.each([
    ['i', 'ascii-insensitive'],
    ['I', 'ascii-insensitive'],
    ['s', 'sensitive'],
    ['S', 'sensitive'],
  ] as const)('normalizes attribute comparison flag %s', (flag, caseSensitivity) => {
    expect(pattern(`[type="TEXT" ${flag}]`)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'attribute',
            name: 'type',
            operator: '=',
            value: 'TEXT',
            caseSensitivity,
          },
        ],
      },
    ])
  })

  it('preserves multiple attribute constraints and combinators', () => {
    expect(pattern('[data-card] > input[disabled][type="text"]')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'attribute', name: 'data-card', operator: null }],
      },
      {
        combinator: 'child',
        tests: [
          { kind: 'type', name: 'input' },
          { kind: 'attribute', name: 'disabled', operator: null },
          {
            kind: 'attribute',
            name: 'type',
            operator: '=',
            value: 'text',
            caseSensitivity: 'default',
          },
        ],
      },
    ])
  })

  it('rejects partially supported attribute selector patterns', () => {
    expect(pattern('.card[data-value="example" x]')).toBeUndefined()
    expect(pattern('[disabled]::before')).toBeUndefined()
    expect(pattern('[disabled]:focus')).toBeUndefined()
  })

  it('rejects column combinator syntax at the parser boundary', () => {
    expect(() => pattern('p || p')).toThrow()
  })

  it('rejects unsupported combinators in selector ASTs', () => {
    const selector = parse('p + p', { context: 'selector' })

    if (selector.type !== 'Selector') {
      throw new Error('Expected a CSS selector')
    }

    const combinator = selector.children.toArray().find((node) => node.type === 'Combinator')

    if (!combinator || combinator.type !== 'Combinator') {
      throw new Error('Expected a CSS combinator')
    }

    combinator.name = '||'

    expect(extractSelectorPattern(selector)).toBeUndefined()
  })

  it('rejects empty selector patterns', () => {
    const selector = parse('.button', { context: 'selector' })

    if (selector.type !== 'Selector') {
      throw new Error('Expected a CSS selector')
    }

    selector.children.clear()

    expect(extractSelectorPattern(selector)).toBeUndefined()
  })
})
