import type { MarkupElement, SelectorTest, StyleRule, StyleSelector } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { rankPropertyDeclarations } from '../src/declaration-priority.js'
import { createSourceLocationResolver } from '../src/source.js'

function element(tagName: string, className = ''): MarkupElement {
  return {
    tagName,
    origin: 'implicit',
    attributes: className ? [{ name: 'class', value: className }] : [],
    children: [],
  }
}

function rule(selectorList: string, property: string, value: string, important = false): StyleRule {
  const content =
    selectorList + ' { ' + property + ': ' + value + (important ? ' !important' : '') + '; }'

  const locate = createSourceLocationResolver({
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  })

  const provenance = { kind: 'authored' } as const

  const selectors = selectorList.split(',').map((part): StyleSelector => {
    const text = part.trim()
    const hover = text.endsWith(':hover')
    const subject = hover ? text.slice(0, -6) : text
    const byClass = subject.startsWith('.')

    const test: SelectorTest = byClass
      ? { kind: 'class', name: subject.slice(1) }
      : subject === '*'
        ? { kind: 'universal' }
        : { kind: 'type', name: subject }

    const start = selectorList.indexOf(text)

    return {
      text,
      pattern: [{ combinator: null, tests: hover ? [test, { kind: 'hover' }] : [test] }],
      specificity: [0, Number(byClass) + Number(hover), byClass || subject === '*' ? 0 : 1],
      location: locate(start, start + text.length),
      provenance,
    }
  })

  return {
    selectorOrigin: 'authored',
    selectors,
    declarations: [
      {
        property,
        value,
        important,
        location: locate(content.indexOf(property + ':'), content.indexOf(';')),
        provenance,
      },
    ],
    conditions: [],
    layers: [],
    nesting: [],
    scopes: [{ kind: 'global' }],
    location: locate(0, content.length),
    provenance,
  }
}

const path = [element('html'), element('body'), element('p', 'status-message')]

describe('rankPropertyDeclarations', () => {
  it('ranks importance, specificity and source order independently', () => {
    const ranking = rankPropertyDeclarations(
      [
        rule('p', 'color', 'red', true),
        rule('.status-message', 'color', 'blue', true),
        rule('.status-message', 'color', 'purple', true),
        rule('.status-message', 'color', 'green'),
        rule('.other', 'color', 'orange', true),
        rule('p', 'padding', '8px'),
      ],
      path,
      'color',
    )

    expect(ranking.leading?.declaration.value).toBe('purple')

    expect(
      ranking.lowerPriority.map(({ candidate, reason }) => [candidate.declaration.value, reason]),
    ).toEqual([
      ['blue', 'source-order'],
      ['red', 'specificity'],
      ['green', 'importance'],
    ])

    expect(ranking.conditional).toEqual([])
    expect(ranking.unsupported).toEqual([])
  })

  it('uses the highest specificity among matching selectors in a selector list', () => {
    const ranking = rankPropertyDeclarations(
      [rule('p, .status-message, *', 'color', 'red'), rule('p', 'color', 'blue')],
      path,
      'color',
    )

    expect(ranking.leading?.selector.text).toBe('.status-message')
    expect(ranking.leading?.declaration.value).toBe('red')
    expect(ranking.lowerPriority).toHaveLength(1)
    expect(ranking.lowerPriority[0]?.reason).toBe('specificity')
  })

  it('keeps hover and media declarations conditional even when important', () => {
    const hover = rule('p:hover', 'color', 'red', true)
    const media = rule('p', 'color', 'blue', true)
    const conditionalMedia: StyleRule = {
      ...media,
      conditions: [{ kind: 'media', text: '@media (min-width: 600px)', location: media.location }],
    }

    const ranking = rankPropertyDeclarations(
      [rule('p', 'color', 'black'), hover, conditionalMedia],
      path,
      'color',
    )

    expect(ranking.leading?.declaration.value).toBe('black')
    expect(ranking.conditional.map(({ declaration }) => declaration.value)).toEqual(['red', 'blue'])
    expect(ranking.unsupported).toEqual([])
    expect(ranking.lowerPriority).toEqual([])
  })

  it('reports shorthand and all as unsupported rather than ranking them as resolved longhands', () => {
    const ranking = rankPropertyDeclarations(
      [
        rule('p', 'background-color', 'blue'),
        rule('.status-message', 'background', 'red', true),
        rule('.status-message', 'all', 'unset', true),
      ],
      path,
      'background-color',
    )

    expect(ranking.leading?.declaration.value).toBe('blue')
    expect(ranking.unsupported.map(({ declaration }) => declaration.property)).toEqual([
      'background',
      'all',
    ])
    expect(ranking.lowerPriority).toEqual([])
  })

  it.each(['--accent', 'direction', 'unicode-bidi'])(
    'does not treat all as affecting %s',
    (property) => {
      const ranking = rankPropertyDeclarations([rule('p', 'all', 'unset')], path, property)

      expect(ranking.leading).toBeUndefined()
      expect(ranking.lowerPriority).toEqual([])
      expect(ranking.conditional).toEqual([])
      expect(ranking.unsupported).toEqual([])
    },
  )

  it('keeps unsupported rule contexts and unavailable selector information separate', () => {
    const base = rule('p', 'color', 'red')

    const unsupported: readonly StyleRule[] = [
      { ...base, selectorOrigin: 'inherited' },
      { ...base, layers: [{ name: 'theme', location: base.location }] },
      { ...base, nesting: [{ selectors: base.selectors, location: base.location }] },
      { ...base, scopes: [] },
      { ...base, scopes: [{ kind: 'css-module', moduleUri: base.location.uri }] },
      {
        ...base,
        selectors: [
          {
            text: 'p',
            pattern: [{ combinator: null, tests: [{ kind: 'type', name: 'p' }] }],
            location: base.location,
            provenance: base.provenance,
          },
        ],
      },
      {
        ...base,
        selectors: [
          {
            text: 'p:first-child',
            specificity: [0, 1, 1],
            location: base.location,
            provenance: base.provenance,
          },
        ],
      },
    ]

    const ranking = rankPropertyDeclarations(
      [rule('.status-message', 'color', 'navy'), ...unsupported],
      path,
      'color',
    )

    expect(ranking.leading?.declaration.value).toBe('navy')
    expect(ranking.unsupported.map((candidate) => candidate.rule)).toEqual(unsupported)
    expect(ranking.conditional).toEqual([])
    expect(ranking.lowerPriority).toEqual([])
  })
})

describe('Template declaration ranking boundaries', () => {
  it('preserves stylesheet candidates without ranking authored template elements', () => {
    const templatePath = path.map((item): MarkupElement => ({
      ...item,
      structure: 'template',
    }))

    const rules = [
      rule('p', 'color', 'red'),
      rule('.status-message', 'color', 'blue', true),
      rule('p:hover', 'color', 'green'),
      rule('.other', 'color', 'purple'),
    ]

    const ranking = rankPropertyDeclarations(
      [...rules, rule('p', 'padding', '8px')],
      templatePath,
      'color',
    )

    expect(ranking.leading).toBeUndefined()
    expect(ranking.lowerPriority).toEqual([])
    expect(ranking.conditional).toEqual([])

    expect(ranking.unsupported.map(({ rule }) => rule)).toEqual(rules)
    expect(ranking.unsupported.map(({ declaration }) => declaration.value)).toEqual([
      'red',
      'blue',
      'green',
      'purple',
    ])
  })

  it('does not establish declaration priority for templates without stylesheet rules', () => {
    const templatePath = path.map((item): MarkupElement => ({
      ...item,
      structure: 'template',
    }))

    expect(rankPropertyDeclarations([], templatePath, 'color')).toEqual({
      leading: undefined,
      lowerPriority: [],
      conditional: [],
      unsupported: [],
    })
  })
})
