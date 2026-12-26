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
    '.button:not(.disabled)',
    ':is(.button, .link)',
    ':where(.card)',
    '.card:has(p)',
    '.button::before',
    'input[disabled]',
    '.button:focus',
    'p + p',
    'p ~ p',
    'svg|a',
    '&:hover',
  ])('does not partially normalize unsupported selector %s', (selector) => {
    expect(pattern(selector)).toBeUndefined()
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
