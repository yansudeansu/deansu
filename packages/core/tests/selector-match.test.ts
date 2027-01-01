import type { MarkupElement, SelectorCompound, SelectorTest } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchSelectorPattern } from '../src/selector-match.js'

function element(tagName: string, attributes: Record<string, string> = {}): MarkupElement {
  return {
    origin: 'implicit',
    tagName,
    namespace: 'http://www.w3.org/1999/xhtml',
    attributes: Object.entries(attributes).map(([name, value]) => ({
      name,
      value,
    })),
    children: [],
  }
}

function compound(
  combinator: SelectorCompound['combinator'],
  ...tests: SelectorTest[]
): SelectorCompound {
  return { combinator, tests }
}

const html = element('html')
const body = element('body')
const card = element('article', { class: 'settings-card' })

const preferences = [html, body, card, element('p')]
const statusMessage = [html, body, element('p', { class: 'status-message' })]

const paragraph = compound(null, { kind: 'type', name: 'p' })
const statusMessageClass = compound(null, { kind: 'class', name: 'status-message' })
const settings = compound(null, { kind: 'class', name: 'settings-card' })
const descendant = compound('descendant', { kind: 'type', name: 'p' })
const child = compound('child', { kind: 'type', name: 'p' })

describe('matchSelectorPattern', () => {
  it('distinguishes paragraphs with different classes and ancestors', () => {
    expect(matchSelectorPattern([paragraph], preferences)).toBe('match')
    expect(matchSelectorPattern([paragraph], statusMessage)).toBe('match')

    expect(matchSelectorPattern([statusMessageClass], preferences)).toBe('no-match')
    expect(matchSelectorPattern([statusMessageClass], statusMessage)).toBe('match')

    expect(matchSelectorPattern([settings, descendant], preferences)).toBe('match')
    expect(matchSelectorPattern([settings, descendant], statusMessage)).toBe('no-match')
  })

  it.each(['adjacent-sibling', 'subsequent-sibling'] as const)(
    'preserves unsupported sibling relationship %s',
    (combinator) => {
      const selector = [paragraph, compound(combinator, { kind: 'type', name: 'p' })]

      expect(matchSelectorPattern(selector, preferences)).toBe('unsupported')
      expect(matchSelectorPattern(selector, statusMessage)).toBe('unsupported')
    },
  )

  it('keeps ancestor declarations separate from direct matches', () => {
    const selector = [compound(null, { kind: 'type', name: 'body' })]

    expect(matchSelectorPattern(selector, [html, body])).toBe('match')
    expect(matchSelectorPattern(selector, statusMessage)).toBe('no-match')
  })

  it('distinguishes children from deeper descendants', () => {
    const nested = [html, body, card, element('div'), element('p')]

    expect(matchSelectorPattern([settings, child], preferences)).toBe('match')
    expect(matchSelectorPattern([settings, child], nested)).toBe('no-match')
    expect(matchSelectorPattern([settings, descendant], nested)).toBe('match')
    expect(matchSelectorPattern([paragraph, descendant], statusMessage)).toBe('no-match')
  })

  it('keeps every possible ancestor for mixed combinators', () => {
    const directCard = compound('child', ...settings.tests)

    const nested = [
      html,
      body,
      card,
      element('div'),
      element('section', { class: 'settings-card' }),
      element('p'),
    ]

    const selector = [compound(null, { kind: 'type', name: 'body' }), directCard, descendant]

    expect(matchSelectorPattern(selector, nested)).toBe('match')
    expect(matchSelectorPattern([settings, child], nested)).toBe('match')
  })

  it('requires all static constraints before reporting hover as conditional', () => {
    const button = compound(
      null,
      { kind: 'type', name: 'BUTTON' },
      { kind: 'class', name: 'button' },
      { kind: 'hover' },
      { kind: 'class', name: 'primary' },
      { kind: 'id', name: 'Save' },
    )

    const match = (classes: string, id = 'Save') =>
      matchSelectorPattern([button], [html, body, element('button', { class: classes, id })])

    expect(match('button\tprimary')).toBe('conditional')
    expect(match('button')).toBe('no-match')
    expect(match('button Primary')).toBe('no-match')
    expect(match('button primary', 'save')).toBe('no-match')
    expect(match('button\u00a0primary')).toBe('no-match')
  })

  it('matches attribute presence without confusing missing and empty values', () => {
    const selector = [
      compound(null, {
        kind: 'attribute',
        name: 'class',
        operator: null,
      }),
    ]

    expect(matchSelectorPattern(selector, statusMessage)).toBe('match')
    expect(matchSelectorPattern(selector, preferences)).toBe('no-match')
    expect(matchSelectorPattern(selector, [html, body, element('div', { class: '' })])).toBe(
      'match',
    )
  })

  it('matches HTML attribute names independently of ASCII case', () => {
    const selector = [
      compound(null, {
        kind: 'attribute',
        name: 'DISABLED',
        operator: null,
      }),
    ]

    expect(matchSelectorPattern(selector, [html, body, element('input', { disabled: '' })])).toBe(
      'match',
    )
  })

  it('applies HTML default attribute value case sensitivity', () => {
    const target = element('input', {
      type: 'TEXT',
      'data-state': 'ACTIVE',
      class: 'Button',
      id: 'Save',
    })

    const path = [html, body, target]

    const compare = (
      name: string,
      value: string,
      caseSensitivity: 'default' | 'sensitive' | 'ascii-insensitive' = 'default',
    ) =>
      matchSelectorPattern(
        [
          compound(null, {
            kind: 'attribute',
            name,
            operator: '=',
            value,
            caseSensitivity,
          }),
        ],
        path,
      )

    expect(compare('TYPE', 'text')).toBe('match')
    expect(compare('type', 'text', 'sensitive')).toBe('no-match')
    expect(compare('data-state', 'active')).toBe('no-match')
    expect(compare('data-state', 'active', 'ascii-insensitive')).toBe('match')
    expect(compare('class', 'button')).toBe('no-match')
    expect(compare('id', 'save')).toBe('no-match')
    expect(compare('missing', '')).toBe('no-match')
  })

  it('combines attribute constraints with ancestor relationships', () => {
    const selector = [
      compound(null, {
        kind: 'attribute',
        name: 'data-card',
        operator: null,
      }),
      compound('child', {
        kind: 'attribute',
        name: 'class',
        operator: '~=',
        value: 'primary',
        caseSensitivity: 'default',
      }),
    ]

    const parent = element('article', { 'data-card': '' })
    const target = element('button', { class: 'button primary' })

    expect(matchSelectorPattern(selector, [html, body, parent, target])).toBe('match')
    expect(matchSelectorPattern(selector, [html, body, parent, element('div'), target])).toBe(
      'no-match',
    )
  })

  it('does not match namespace-qualified attributes as ordinary attributes', () => {
    const selector = [
      compound(null, {
        kind: 'attribute',
        name: 'href',
        operator: null,
      }),
    ]

    for (const qualification of [{ namespace: 'urn:example' }, { prefix: 'custom' }]) {
      const target: MarkupElement = {
        ...element('a'),
        attributes: [{ name: 'href', value: '#example', ...qualification }],
      }

      expect(matchSelectorPattern(selector, [html, body, target])).toBe('no-match')
    }
  })

  it('preserves uncertainty for unresolved dynamic attribute writes', () => {
    const location = {
      uri: 'file:///index.html',
      range: {
        start: { offset: 0, line: 0, column: 0 },
        end: { offset: 1, line: 0, column: 1 },
      },
    }

    const target: MarkupElement = {
      ...element('input', { disabled: '' }),
      dynamicAttributes: [
        {
          kind: 'spread',
          expression: 'props',
          location,
          expressionLocation: location,
        },
      ],
    }

    const selector = [
      compound(null, {
        kind: 'attribute',
        name: 'disabled',
        operator: null,
      }),
    ]

    expect(matchSelectorPattern(selector, [html, body, target])).toBe('unsupported')
  })

  it('distinguishes :root from the universal selector', () => {
    const root = compound(null, { kind: 'root' })

    expect(matchSelectorPattern([root], [html])).toBe('match')
    expect(matchSelectorPattern([root], statusMessage)).toBe('no-match')

    expect(matchSelectorPattern([compound(null, { kind: 'universal' })], statusMessage)).toBe(
      'match',
    )
  })

  it('rejects missing patterns, malformed chains and incomplete paths', () => {
    expect(matchSelectorPattern(undefined, statusMessage)).toBe('unsupported')
    expect(matchSelectorPattern([], statusMessage)).toBe('unsupported')
    expect(matchSelectorPattern([child], statusMessage)).toBe('unsupported')
    expect(matchSelectorPattern([compound(null)], statusMessage)).toBe('unsupported')
    expect(matchSelectorPattern([paragraph, paragraph], statusMessage)).toBe('unsupported')
    expect(matchSelectorPattern([paragraph], [])).toBe('unsupported')
    expect(matchSelectorPattern([paragraph], [element('p')])).toBe('unsupported')

    expect(matchSelectorPattern([paragraph], [html, { ...body, namespace: 'urn:other' }])).toBe(
      'unsupported',
    )
  })
})

describe('Selector evaluation limits', () => {
  it('preserves ordinary matching for longer supported chains', () => {
    const path = [html, ...Array.from({ length: 64 }, () => element('div'))]

    const pattern = [
      compound(null, { kind: 'type', name: 'html' }),
      ...Array.from({ length: 64 }, () => compound('child', { kind: 'type', name: 'div' })),
    ]

    expect(matchSelectorPattern(pattern, path)).toBe('match')
  })

  it('rejects excessively long selector chains conservatively', () => {
    const pattern = [
      compound(null, { kind: 'universal' }),
      ...Array.from({ length: 1024 }, () => compound('descendant', { kind: 'universal' })),
    ]

    expect(matchSelectorPattern(pattern, preferences)).toBe('unsupported')
  })

  it('preserves uncertainty when the evaluation budget is exhausted', () => {
    const pattern = [
      compound(null, ...Array.from({ length: 65536 }, (): SelectorTest => ({ kind: 'universal' }))),
    ]

    expect(matchSelectorPattern(pattern, preferences)).toBe('unsupported')
  })
})

describe('Template structure boundaries', () => {
  it('rejects authored template roots even when they resemble HTML documents', () => {
    const template: MarkupElement = {
      ...html,
      structure: 'template',
    }

    expect(matchSelectorPattern([compound(null, { kind: 'root' })], [template])).toBe('unsupported')

    expect(matchSelectorPattern([paragraph], [template, body, element('p')])).toBe('unsupported')
  })

  it('rejects template structures anywhere in the inspected element path', () => {
    const templateAncestor: MarkupElement = {
      ...card,
      structure: 'template',
    }

    const templateTarget: MarkupElement = {
      ...element('p'),
      structure: 'template',
    }

    expect(
      matchSelectorPattern([settings, descendant], [html, body, templateAncestor, element('p')]),
    ).toBe('unsupported')

    expect(matchSelectorPattern([paragraph], [html, body, templateTarget])).toBe('unsupported')

    expect(
      matchSelectorPattern([compound(null, { kind: 'universal' })], [html, body, templateTarget]),
    ).toBe('unsupported')
  })

  it('continues matching explicitly identified document structures', () => {
    const path = statusMessage.map((item): MarkupElement => ({
      ...item,
      structure: 'document',
    }))

    expect(matchSelectorPattern([paragraph], path)).toBe('match')
    expect(matchSelectorPattern([statusMessageClass], path)).toBe('match')
    expect(matchSelectorPattern([settings], path)).toBe('no-match')
  })

  it('preserves compatibility with existing unclassified HTML structures', () => {
    expect(matchSelectorPattern([paragraph], statusMessage)).toBe('match')
    expect(matchSelectorPattern([settings, descendant], preferences)).toBe('match')
    expect(matchSelectorPattern([settings, descendant], statusMessage)).toBe('no-match')
  })
})
