import type {
  SelectorAttribute,
  SelectorPseudo,
  SourceLocation,
  StyleRule,
  StyleScope,
  StyleSelector,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeVueStyleBoundaries, vueSelectorArgumentPseudos } from '../src/index.js'

function location(start: number, end: number, uri = 'file:///Example.vue'): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

const owner = location(0, 500)
const scopes: readonly StyleScope[] = [{ kind: 'component', owner }]

function createPseudo(
  name: string,
  kind: SelectorPseudo['kind'] = 'pseudo-class',
  argument = '.label',
  start = 100,
): SelectorPseudo {
  const prefix = kind === 'pseudo-class' ? ':' : '::'
  const argumentStart = start + prefix.length + name.length + 1
  const argumentEnd = argumentStart + argument.length

  return {
    name,
    kind,
    location: location(start, argumentEnd + 1),
    argument: {
      text: argument,
      location: location(argumentStart, argumentEnd),
    },
  }
}

function createAttribute(name: string, start = 100): SelectorAttribute {
  return {
    name,
    location: location(start, start + name.length + 2),
    matcher: null,
    value: null,
    flags: null,
  }
}

function createRule(syntax: Pick<StyleSelector, 'pseudos' | 'attributes'> = {}): StyleRule {
  return {
    selectors: [
      {
        text: '.example',
        location: location(100, 200),
        provenance: { kind: 'authored' },
        ...syntax,
      },
    ],
    selectorOrigin: 'authored',
    declarations: [],
    conditions: [],
    scopes: [{ kind: 'global' }],
    location: location(100, 250),
    provenance: { kind: 'authored' },
  }
}

describe('vueSelectorArgumentPseudos', () => {
  it('exposes immutable styling grammar configuration', () => {
    expect(vueSelectorArgumentPseudos).toEqual([
      'deep',
      'global',
      'v-deep',
      'v-global',
      'v-slotted',
    ])

    expect(Object.isFrozen(vueSelectorArgumentPseudos)).toBe(true)
  })
})

describe('analyzeVueStyleBoundaries', () => {
  it.each([
    ['deep', 'pseudo-class', 'deep'],
    ['global', 'pseudo-class', 'global'],
    ['slotted', 'pseudo-class', 'slotted'],
    ['v-deep', 'pseudo-class', 'deep'],
    ['v-global', 'pseudo-class', 'global'],
    ['v-slotted', 'pseudo-class', 'slotted'],
    ['v-deep', 'pseudo-element', 'deep'],
    ['v-global', 'pseudo-element', 'global'],
    ['v-slotted', 'pseudo-element', 'slotted'],
  ] as const)('interprets %s (%s) as a potential %s boundary', (name, kind, expected) => {
    const pseudo = createPseudo(name, kind)
    const rule = createRule({ pseudos: [pseudo] })
    const result = analyzeVueStyleBoundaries([rule], scopes)

    expect(result.boundaries).toEqual([
      {
        kind: expected,
        framework: 'vue',
        selectorLocation: rule.selectors[0]?.location,
        location: pseudo.location,
        owner,
        argumentLocation: pseudo.argument?.location,
        evidence: {
          kind: 'inferred',
          reason: expect.any(String),
          locations: [owner, pseudo.location, pseudo.argument?.location],
        },
      },
    ])

    expect(result.scopeAttributes).toEqual([])
  })

  it('returns empty findings without rules', () => {
    expect(analyzeVueStyleBoundaries([], scopes)).toEqual({
      boundaries: [],
      scopeAttributes: [],
    })
  })

  it('handles unavailable selector syntax', () => {
    expect(analyzeVueStyleBoundaries([createRule()], scopes)).toEqual({
      boundaries: [],
      scopeAttributes: [],
    })
  })

  it.each([
    [],
    [{ kind: 'global' }],
    [{ kind: 'unknown' }],
    [{ kind: 'shadow-root' }],
  ] satisfies readonly (readonly StyleScope[])[])(
    'does not infer Vue boundaries without component scope: %j',
    (...unscoped) => {
      const rule = createRule({
        pseudos: [createPseudo('deep')],
      })

      expect(analyzeVueStyleBoundaries([rule], unscoped).boundaries).toEqual([])
    },
  )

  it('preserves component ownership alongside other scopes', () => {
    const rule = createRule({
      pseudos: [createPseudo('global')],
    })

    const result = analyzeVueStyleBoundaries([rule], [...scopes, { kind: 'unknown' }])

    expect(result.boundaries[0]?.owner).toEqual(owner)
  })

  it.each([
    ['hover', 'pseudo-class'],
    ['custom', 'pseudo-class'],
    ['slotted', 'pseudo-element'],
    ['deep', 'pseudo-element'],
    ['global', 'pseudo-element'],
    ['before', 'pseudo-element'],
  ] as const)('ignores unrelated syntax %s (%s)', (name, kind) => {
    const rule = createRule({
      pseudos: [createPseudo(name, kind)],
    })

    expect(analyzeVueStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })

  it.each(['', ' ', '\n\t'])('ignores empty functional arguments %j', (argument) => {
    const rule = createRule({
      pseudos: [createPseudo('deep', 'pseudo-class', argument)],
    })

    expect(analyzeVueStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })

  it('does not interpret non-functional legacy syntax', () => {
    const rule = createRule({
      pseudos: [
        {
          name: 'v-deep',
          kind: 'pseudo-element',
          location: location(100, 108),
        },
      ],
    })

    expect(analyzeVueStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })

  it('does not interpret nested pseudo-selectors as direct boundaries', () => {
    const outer = createPseudo('not', 'pseudo-class', ':deep(.label)')
    const inner = createPseudo('deep', 'pseudo-class', '.label', 105)
    const rule = createRule({ pseudos: [outer, inner] })

    expect(analyzeVueStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })

  it('preserves a direct boundary containing nested syntax', () => {
    const outer = createPseudo('deep', 'pseudo-class', ':is(.label)')
    const inner = createPseudo('is', 'pseudo-class', '.label', 106)
    const rule = createRule({ pseudos: [outer, inner] })

    const result = analyzeVueStyleBoundaries([rule], scopes)

    expect(result.boundaries.map(({ kind }) => kind)).toEqual(['deep'])
  })

  it('preserves multiple direct boundary occurrences', () => {
    const rule = createRule({
      pseudos: [createPseudo('deep'), createPseudo('global', 'pseudo-class', '.theme', 150)],
    })

    expect(analyzeVueStyleBoundaries([rule], scopes).boundaries.map(({ kind }) => kind)).toEqual([
      'deep',
      'global',
    ])
  })

  it.each([
    ['data-v-example', 'component'],
    ['data-v-a1b2c3d4', 'component'],
    ['data-v-example-s', 'slot'],
  ] as const)('recognizes %s as a potential %s scope attribute', (name, kind) => {
    const attribute = createAttribute(name)
    const rule = createRule({ attributes: [attribute] })

    const result = analyzeVueStyleBoundaries([rule], scopes)

    expect(result.scopeAttributes).toEqual([
      {
        framework: 'vue',
        kind,
        name,
        location: attribute.location,
        selectorLocation: rule.selectors[0]?.location,
        evidence: {
          kind: 'inferred',
          reason: expect.any(String),
          locations: [attribute.location],
        },
      },
    ])
  })

  it.each([
    'data-state',
    'data-v',
    'data-v-',
    'data-v-example-other',
    'data-v-example-s-extra',
    'DATA-V-example',
  ])('ignores unrelated attribute names %s', (name) => {
    const rule = createRule({
      attributes: [createAttribute(name)],
    })

    expect(analyzeVueStyleBoundaries([rule], scopes).scopeAttributes).toEqual([])
  })

  it('discovers scope attribute candidates without component scope', () => {
    const rule = createRule({
      attributes: [createAttribute('data-v-example')],
    })

    const result = analyzeVueStyleBoundaries([rule], [{ kind: 'global' }])

    expect(result.boundaries).toEqual([])
    expect(result.scopeAttributes).toHaveLength(1)
    expect(result.scopeAttributes[0]).not.toHaveProperty('owner')
  })

  it('avoids duplicate findings from inherited selectors', () => {
    const rule = createRule({
      pseudos: [createPseudo('deep')],
      attributes: [createAttribute('data-v-example', 150)],
    })

    const inherited: StyleRule = {
      ...rule,
      selectorOrigin: 'inherited',
    }

    expect(analyzeVueStyleBoundaries([rule, inherited], scopes)).toEqual(
      analyzeVueStyleBoundaries([rule], scopes),
    )
  })

  it('does not mutate normalized styling rules', () => {
    const rule = createRule({
      pseudos: [createPseudo('deep')],
      attributes: [createAttribute('data-v-example', 150)],
    })

    const original = JSON.stringify(rule)

    analyzeVueStyleBoundaries([rule], scopes)

    expect(JSON.stringify(rule)).toBe(original)
  })
})
