import type { MarkupElement, SelectorAttributeTest } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchContextualSelectorPattern, matchSelectorPattern } from '../src/selector-match.js'

const html = 'http://www.w3.org/1999/xhtml'
const svg = 'http://www.w3.org/2000/svg'
const mathml = 'http://www.w3.org/1998/Math/MathML'

function element(
  tagName: string,
  namespace: string,
  attributes: MarkupElement['attributes'] = [],
  children: readonly MarkupElement[] = [],
): MarkupElement {
  return {
    origin: 'implicit',
    structure: 'document',
    identity: 'native',
    tagName,
    namespace,
    attributes,
    children,
  }
}

function match(test: SelectorAttributeTest, target: MarkupElement) {
  const root = element('html', html, [], [target])

  return matchContextualSelectorPattern([{ combinator: null, tests: [test] }], [root, target])
}

describe('contextual namespace-aware attributes', () => {
  it.each([
    ['viewBox', 'match'],
    ['viewbox', 'no-match'],
    ['VIEWBOX', 'no-match'],
  ] as const)('matches SVG attribute name %s', (name, expected) => {
    expect(
      match(
        { kind: 'attribute', name, operator: null },
        element('svg', svg, [{ name: 'viewBox', value: '0 0 10 10' }]),
      ),
    ).toBe(expected)
  })

  it.each([
    ['default', 'no-match'],
    ['sensitive', 'no-match'],
    ['ascii-insensitive', 'match'],
  ] as const)('compares foreign values using %s sensitivity', (caseSensitivity, expected) => {
    expect(
      match(
        {
          kind: 'attribute',
          name: 'type',
          operator: '=',
          value: 'EXAMPLE',
          caseSensitivity,
        },
        element('svg', svg, [{ name: 'type', value: 'example' }]),
      ),
    ).toBe(expected)
  })

  it('retains HTML attribute name and value semantics', () => {
    expect(
      match(
        {
          kind: 'attribute',
          name: 'TYPE',
          operator: '=',
          value: 'TEXT',
          caseSensitivity: 'default',
        },
        element('input', html, [{ name: 'type', value: 'text' }]),
      ),
    ).toBe('match')
  })

  it('matches MathML attributes without HTML name folding', () => {
    const target = element('mi', mathml, [{ name: 'mathvariant', value: 'normal' }])

    expect(match({ kind: 'attribute', name: 'mathvariant', operator: null }, target)).toBe('match')

    expect(match({ kind: 'attribute', name: 'MATHVARIANT', operator: null }, target)).toBe(
      'no-match',
    )
  })

  it('excludes namespaced attributes from unqualified selectors', () => {
    expect(
      match(
        { kind: 'attribute', name: 'href', operator: null },
        element('use', svg, [
          {
            name: 'href',
            value: '#shape',
            namespace: 'http://www.w3.org/1999/xlink',
            prefix: 'xlink',
          },
        ]),
      ),
    ).toBe('no-match')
  })

  it('matches an ordinary attribute alongside a namespaced attribute', () => {
    expect(
      match(
        {
          kind: 'attribute',
          name: 'href',
          operator: '=',
          value: '#ordinary',
          caseSensitivity: 'default',
        },
        element('use', svg, [
          {
            name: 'href',
            value: '#shape',
            namespace: 'http://www.w3.org/1999/xlink',
            prefix: 'xlink',
          },
          { name: 'href', value: '#ordinary' },
        ]),
      ),
    ).toBe('match')
  })

  it.each([
    ['class', 'card  active', 'match'],
    ['class', 'card active', 'no-match'],
    ['CLASS', 'card  active', 'no-match'],
  ] as const)('preserves foreign class serialization for %s %j', (name, value, expected) => {
    const target: MarkupElement = {
      ...element('g', svg, [{ name: 'class', value: 'card  active' }]),
      classEvidence: {
        established: ['card', 'active'],
        possible: [],
        complete: true,
      },
    }

    expect(
      match(
        {
          kind: 'attribute',
          name,
          operator: '=',
          value,
          caseSensitivity: 'default',
        },
        target,
      ),
    ).toBe(expected)
  })

  it('preserves uncertainty for foreign template attributes', () => {
    const target: MarkupElement = {
      ...element('svg', svg, [{ name: 'viewBox', value: '0 0 10 10' }]),
      structure: 'template',
    }

    expect(
      matchContextualSelectorPattern(
        [
          {
            combinator: null,
            tests: [{ kind: 'attribute', name: 'viewBox', operator: null }],
          },
        ],
        [target],
      ),
    ).toBe('uncertain')
  })

  describe('unknown template namespace', () => {
    const target: MarkupElement = {
      origin: 'implicit',
      structure: 'template',
      identity: 'native',
      tagName: 'input',
      attributes: [],
      children: [],
      attributeEvidence: {
        complete: true,
        attributes: [
          {
            name: 'data-state',
            values: ['Open'],
            mayBeAbsent: false,
            complete: true,
          },
          {
            name: 'type',
            values: ['text'],
            mayBeAbsent: false,
            complete: true,
          },
        ],
      },
    }

    function matchUnknownNamespace(test: SelectorAttributeTest) {
      return matchContextualSelectorPattern([{ combinator: null, tests: [test] }], [target])
    }

    it.each([
      ['data-state', 'match'],
      ['DATA-STATE', 'uncertain'],
      ['missing', 'no-match'],
    ] as const)('evaluates presence of %s as %s', (name, expected) => {
      expect(matchUnknownNamespace({ kind: 'attribute', name, operator: null })).toBe(expected)
    })

    it.each([
      ['data-state', 'Open', 'default', 'match'],
      ['data-state', 'closed', 'default', 'no-match'],
      ['data-state', 'open', 'default', 'no-match'],
      ['data-state', 'open', 'ascii-insensitive', 'match'],
      ['DATA-STATE', 'Open', 'default', 'uncertain'],
      ['type', 'TEXT', 'default', 'uncertain'],
      ['type', 'TEXT', 'sensitive', 'no-match'],
      ['type', 'TEXT', 'ascii-insensitive', 'match'],
      ['type', 'text', 'default', 'match'],
    ] as const)(
      'evaluates %s=%s with %s sensitivity as %s',
      (name, value, caseSensitivity, expected) => {
        expect(
          matchUnknownNamespace({
            kind: 'attribute',
            name,
            operator: '=',
            value,
            caseSensitivity,
          }),
        ).toBe(expected)
      },
    )
  })

  it('preserves legacy foreign element restrictions', () => {
    const target = element('svg', svg)
    const root = element('html', html, [], [target])

    expect(
      matchSelectorPattern(
        [{ combinator: null, tests: [{ kind: 'type', name: 'svg' }] }],
        [root, target],
      ),
    ).toBe('unsupported')
  })
})
