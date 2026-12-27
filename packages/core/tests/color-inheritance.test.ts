import type { MarkupElement, SelectorTest, StyleRule } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { traceColorInheritance } from '../src/color-inheritance.js'
import { createSourceLocationResolver } from '../src/source.js'

function element(tagName: string, className = ''): MarkupElement {
  return {
    tagName,
    origin: 'implicit',
    attributes: className ? [{ name: 'class', value: className }] : [],
    children: [],
  }
}

function rule(selector: string, value: string, important = false): StyleRule {
  const content = selector + ' { color: ' + value + (important ? ' !important' : '') + '; }'

  const locate = createSourceLocationResolver({
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  })

  const provenance = { kind: 'authored' } as const
  const byClass = selector.startsWith('.')

  const test: SelectorTest = byClass
    ? { kind: 'class', name: selector.slice(1) }
    : { kind: 'type', name: selector }

  return {
    selectorOrigin: 'authored',
    selectors: [
      {
        text: selector,
        pattern: [{ combinator: null, tests: [test] }],
        specificity: byClass ? [0, 1, 0] : [0, 0, 1],
        location: locate(0, selector.length),
        provenance,
      },
    ],
    declarations: [
      {
        property: 'color',
        value,
        important,
        location: locate(content.indexOf('color:'), content.indexOf(';')),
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

const root = element('html')
const body = element('body')

const description = [root, body, element('article'), element('p')]
const status = [root, body, element('p', 'status-message')]

const base = rule('body', '#141c25')

describe('traceColorInheritance', () => {
  it('follows the project description through the card to the body', () => {
    const trace = traceColorInheritance([base], description)

    expect(trace.map((step) => [step.element.tagName, step.kind])).toEqual([
      ['p', 'inherit'],
      ['article', 'inherit'],
      ['body', 'declaration'],
    ])

    expect(trace[2]?.ranking.leading?.declaration).toBe(base.declarations[0])
  })

  it('only ranks declarations on the same element against one another', () => {
    const trace = traceColorInheritance(
      [rule('body', '#141c25', true), rule('.status-message', 'hotpink'), rule('p', 'purple')],
      status,
    )

    expect(trace.map((step) => step.kind)).toEqual(['declaration', 'ancestor'])

    expect(trace[0]?.ranking.leading?.selector.text).toBe('.status-message')
    expect(trace[0]?.ranking.lowerPriority).toHaveLength(1)

    expect(trace[0]?.ranking.lowerPriority[0]).toMatchObject({
      candidate: {
        selector: { text: 'p' },
      },
      reason: 'specificity',
    })

    expect(trace[1]?.ranking.leading?.selector.text).toBe('body')
  })

  it.each(['inherit', 'unset', 'currentColor'])('follows %s to the nearest source', (value) => {
    const trace = traceColorInheritance(
      [base, rule('article', 'navy'), rule('p', value)],
      description,
    )

    expect(trace[0]?.kind).toBe('inherit')
    expect(trace[1]?.ranking.leading?.declaration.value).toBe('navy')
    expect(trace[1]?.kind).toBe('declaration')
  })

  it('stops inheritance at initial', () => {
    const trace = traceColorInheritance([base, rule('p', 'initial')], description)

    expect(trace.map((step) => step.kind)).toEqual(['initial', 'ancestor'])
  })

  it('does not treat a fragment as the document root', () => {
    expect(traceColorInheritance([], [element('p')])).toEqual([])
    expect(traceColorInheritance([], [])).toEqual([])
  })

  it('reaches the initial value at the root', () => {
    expect(traceColorInheritance([], description).at(-1)?.kind).toBe('initial')
  })

  it.each([
    '',
    'revert',
    'revert-layer',
    'var(--ink)',
    'env(ink)',
    'attr(data-color)',
    'inherit /* note */',
    'r\\65 d',
  ])('leaves %s unresolved', (value) => {
    const trace = traceColorInheritance([base, rule('p', value)], status)

    expect(trace.map((step) => step.kind)).toEqual(['unresolved'])
  })

  it('keeps hover conditional even when a base color exists', () => {
    const hover = rule('p', 'red')

    const selectors = hover.selectors.map((selector) => ({
      ...selector,
      text: 'p:hover',
      specificity: [0, 1, 1] as const,
      pattern: [
        {
          combinator: null,
          tests: [{ kind: 'type', name: 'p' }, { kind: 'hover' }],
        },
      ] as const,
    }))

    const trace = traceColorInheritance(
      [base, rule('p', 'purple'), { ...hover, selectors }],
      status,
    )

    expect(trace[0]?.kind).toBe('unresolved')
    expect(trace[0]?.ranking.conditional).toHaveLength(1)
    expect(trace[0]?.ranking.leading?.declaration.value).toBe('purple')
  })

  it('keeps unsupported rules visible without assuming inheritance', () => {
    const layered = {
      ...base,
      layers: [{ name: 'theme', location: base.location }],
    }

    const trace = traceColorInheritance([layered], description)

    expect(trace.at(-1)?.kind).toBe('unresolved')
    expect(trace.at(-1)?.ranking.unsupported).toHaveLength(1)
  })
})
