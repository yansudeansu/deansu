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
