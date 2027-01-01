import { parse } from 'css-tree'
import { describe, expect, it } from 'vitest'
import { extractSelectorPattern } from '../src/selector-pattern.js'

function pattern(selector: string) {
  const node = parse(selector, { context: 'selector' })

  if (node.type !== 'Selector') {
    throw new Error('Expected a CSS selector')
  }

  return extractSelectorPattern(node)
}

describe('Structural selector patterns', () => {
  it.each([
    [':first-child', 'all', 'forward'],
    [':last-child', 'all', 'reverse'],
    [':first-of-type', 'same-type', 'forward'],
    [':last-of-type', 'same-type', 'reverse'],
  ] as const)('normalizes %s', (selector, selection, direction) => {
    expect(pattern(selector)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'structural',
            selection: { kind: selection },
            constraint: {
              kind: 'position',
              direction,
              a: 0,
              b: 1,
            },
          },
        ],
      },
    ])
  })

  it.each([
    [':only-child', 'all'],
    [':only-of-type', 'same-type'],
  ] as const)('normalizes %s', (selector, selection) => {
    expect(pattern(selector)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'structural',
            selection: { kind: selection },
            constraint: { kind: 'only' },
          },
        ],
      },
    ])
  })

  it.each([
    [':nth-child(odd)', 'all', 'forward', 2, 1],
    [':nth-child(even)', 'all', 'forward', 2, 0],
    [':nth-child(3)', 'all', 'forward', 0, 3],
    [':nth-child(n)', 'all', 'forward', 1, 0],
    [':nth-child(-n+3)', 'all', 'forward', -1, 3],
    [':nth-child(3n-2)', 'all', 'forward', 3, -2],
    [':nth-child(0)', 'all', 'forward', 0, 0],
    [':nth-child(-2)', 'all', 'forward', 0, -2],
    [':nth-last-child(2n)', 'all', 'reverse', 2, 0],
    [':nth-of-type(2n+1)', 'same-type', 'forward', 2, 1],
    [':nth-last-of-type(3)', 'same-type', 'reverse', 0, 3],
  ] as const)('normalizes formula in %s', (selector, selection, direction, a, b) => {
    expect(pattern(selector)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'structural',
            selection: { kind: selection },
            constraint: {
              kind: 'position',
              direction,
              a,
              b,
            },
          },
        ],
      },
    ])
  })

  it.each([
    ['nth-child', 'forward'],
    ['nth-last-child', 'reverse'],
  ] as const)('normalizes filtered %s', (name, direction) => {
    expect(pattern(`:${name}(2n+1 of .card, .panel)`)).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'structural',
            selection: {
              kind: 'filtered',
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
            constraint: {
              kind: 'position',
              direction,
              a: 2,
              b: 1,
            },
          },
        ],
      },
    ])
  })

  it('preserves complex filtered selector arguments', () => {
    expect(pattern(':nth-child(2 of main > .card)')).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'structural',
            selection: {
              kind: 'filtered',
              selectors: [
                [
                  {
                    combinator: null,
                    tests: [{ kind: 'type', name: 'main' }],
                  },
                  {
                    combinator: 'child',
                    tests: [{ kind: 'class', name: 'card' }],
                  },
                ],
              ],
            },
            constraint: {
              kind: 'position',
              direction: 'forward',
              a: 0,
              b: 2,
            },
          },
        ],
      },
    ])
  })

  it('preserves structural constraints in ordinary compounds', () => {
    expect(pattern('main > .card:first-child')).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'type', name: 'main' }],
      },
      {
        combinator: 'child',
        tests: [
          { kind: 'class', name: 'card' },
          {
            kind: 'structural',
            selection: { kind: 'all' },
            constraint: {
              kind: 'position',
              direction: 'forward',
              a: 0,
              b: 1,
            },
          },
        ],
      },
    ])
  })

  it('preserves structural constraints inside functional selectors', () => {
    expect(pattern(':not(:first-child)')).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'functional',
            name: 'not',
            selectors: [
              [
                {
                  combinator: null,
                  tests: [
                    {
                      kind: 'structural',
                      selection: { kind: 'all' },
                      constraint: {
                        kind: 'position',
                        direction: 'forward',
                        a: 0,
                        b: 1,
                      },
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

  it('preserves functional constraints inside filtered selectors', () => {
    expect(pattern(':nth-child(2 of :not(.disabled))')).toEqual([
      {
        combinator: null,
        tests: [
          {
            kind: 'structural',
            selection: {
              kind: 'filtered',
              selectors: [
                [
                  {
                    combinator: null,
                    tests: [
                      {
                        kind: 'functional',
                        name: 'not',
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
            constraint: {
              kind: 'position',
              direction: 'forward',
              a: 0,
              b: 2,
            },
          },
        ],
      },
    ])
  })

  it.each([
    [':FIRST-CHILD', ':first-child'],
    [':NTH-CHILD(ODD)', ':nth-child(odd)'],
    [':LAST-OF-TYPE', ':last-of-type'],
  ])('normalizes case in %s', (selector, equivalent) => {
    expect(pattern(selector)).toBeDefined()
    expect(pattern(selector)).toEqual(pattern(equivalent))
  })

  it.each([
    ':nth-child(2 of .card, :focus)',
    ':nth-child(2 of :has(p))',
    ':nth-last-child(2 of ::before)',
    ':not(:nth-child(2 of :focus))',
    ':nth-child(9007199254740993)',
    ':nth-child(9007199254740993n)',
    ':empty',
  ])('does not partially normalize %s', (selector) => {
    expect(pattern(selector)).toBeUndefined()
  })

  it('rejects excessively nested filtered selectors', () => {
    const selector = ':nth-child(2 of '.repeat(40) + '.card' + ')'.repeat(40)

    expect(pattern(selector)).toBeUndefined()
  })
})
