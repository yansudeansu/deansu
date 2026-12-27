import type {
  SelectorCombinator,
  SelectorPseudo,
  SourceLocation,
  StyleRule,
  StyleScope,
  StyleSelector,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeAngularStyleBoundaries } from '../src/index.js'

function location(start: number, end: number, uri = 'file:///Example.ts'): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

const owner = location(0, 500)
const emulated: readonly StyleScope[] = [{ kind: 'component', owner }]
const shadow: readonly StyleScope[] = [{ kind: 'shadow-root', owner }]

function createPseudo(
  name: string,
  kind: SelectorPseudo['kind'] = 'pseudo-class',
  argument?: string,
  start = 100,
): SelectorPseudo {
  const prefixLength = kind === 'pseudo-class' ? 1 : 2
  const end = start + prefixLength + name.length

  return {
    name,
    kind,
    location: location(start, argument === undefined ? end : end + argument.length + 2),
    ...(argument === undefined
      ? {}
      : {
          argument: {
            text: argument,
            location: location(end + 1, end + 1 + argument.length),
          },
        }),
  }
}

function createCombinator(name: string, start: number, uri?: string): SelectorCombinator {
  return {
    name,
    location: location(start, start + name.length, uri),
  }
}

function createRule(syntax: Pick<StyleSelector, 'pseudos' | 'combinators'> = {}): StyleRule {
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

describe('analyzeAngularStyleBoundaries', () => {
  it.each([
    ['host', undefined, 'host'],
    ['host', '.active', 'host'],
    ['host-context', '.theme', 'host-context'],
  ] as const)('interprets %s with argument %s', (name, argument, kind) => {
    const pseudo = createPseudo(name, 'pseudo-class', argument)
    const rule = createRule({ pseudos: [pseudo] })

    for (const scopes of [emulated, shadow]) {
      expect(analyzeAngularStyleBoundaries([rule], scopes)).toEqual({
        boundaries: [
          {
            kind,
            framework: 'angular',
            selectorLocation: rule.selectors[0]?.location,
            location: pseudo.location,
            owner,
            ...(pseudo.argument ? { argumentLocation: pseudo.argument.location } : {}),
            evidence: {
              kind: 'inferred',
              reason: expect.any(String),
              locations: [
                owner,
                pseudo.location,
                ...(pseudo.argument ? [pseudo.argument.location] : []),
              ],
            },
          },
        ],
        scopeAttributes: [],
      })
    }
  })

  it('recognizes bare ng-deep only in emulated encapsulation', () => {
    const pseudo = createPseudo('ng-deep', 'pseudo-element')
    const rule = createRule({ pseudos: [pseudo] })

    expect(analyzeAngularStyleBoundaries([rule], emulated).boundaries).toEqual([
      {
        kind: 'deep',
        framework: 'angular',
        selectorLocation: rule.selectors[0]?.location,
        location: pseudo.location,
        owner,
        evidence: {
          kind: 'inferred',
          reason: expect.any(String),
          locations: [owner, pseudo.location],
        },
      },
    ])

    expect(analyzeAngularStyleBoundaries([rule], shadow).boundaries).toEqual([])
  })

  it.each([
    createPseudo('host', 'pseudo-class', ''),
    createPseudo('host', 'pseudo-class', '  '),
    createPseudo('host', 'pseudo-element'),
    createPseudo('host-context'),
    createPseudo('host-context', 'pseudo-class', ''),
    createPseudo('host-context', 'pseudo-class', '  '),
    createPseudo('host-context', 'pseudo-element', '.theme'),
    createPseudo('ng-deep'),
    createPseudo('ng-deep', 'pseudo-element', ''),
    createPseudo('ng-deep', 'pseudo-element', '.label'),
    createPseudo('hover'),
    createPseudo('before', 'pseudo-element'),
  ])('ignores unsupported pseudo syntax: $name ($kind)', (pseudo) => {
    const rule = createRule({ pseudos: [pseudo] })

    expect(analyzeAngularStyleBoundaries([rule], emulated).boundaries).toEqual([])
  })

  it.each([
    [{ kind: 'global' }],
    [{ kind: 'unknown' }],
    [{ kind: 'shadow-root' }],
    [],
  ] satisfies readonly (readonly StyleScope[])[])(
    'does not infer boundaries without an owned encapsulation scope: %j',
    (...args) => {
      const scopes = args as readonly StyleScope[]
      const rule = createRule({
        pseudos: [createPseudo('host'), createPseudo('ng-deep', 'pseudo-element')],
        combinators: [createCombinator('/deep/', 150)],
      })

      expect(analyzeAngularStyleBoundaries([rule], scopes)).toEqual({
        boundaries: [],
        scopeAttributes: [],
      })
    },
  )

  it.each([
    [createCombinator('/deep/', 120)],
    [createCombinator('>', 120), createCombinator('>', 121), createCombinator('>', 122)],
  ])('recognizes legacy deep combinators: %j', (...combinators) => {
    const rule = createRule({ combinators })

    expect(analyzeAngularStyleBoundaries([rule], emulated).boundaries).toMatchObject([
      {
        kind: 'deep',
        framework: 'angular',
        owner,
        location: {
          uri: owner.uri,
          range: {
            start: combinators[0]?.location.range.start,
            end: combinators.at(-1)?.location.range.end,
          },
        },
      },
    ])

    expect(analyzeAngularStyleBoundaries([rule], shadow).boundaries).toEqual([])
  })

  it.each([
    [createCombinator('>', 120)],
    [createCombinator('>', 120), createCombinator('>', 121)],
    [createCombinator('>', 120), createCombinator('>', 122), createCombinator('>', 124)],
    [
      createCombinator('>', 120),
      createCombinator('>', 121),
      createCombinator('>', 122),
      createCombinator('>', 123),
    ],
    [createCombinator('>', 120), createCombinator('+', 121), createCombinator('>', 122)],
    [
      createCombinator('>', 120),
      createCombinator('>', 121),
      createCombinator('>', 122, 'file:///Other.css'),
    ],
  ])('does not interpret unrelated combinators as deep: %j', (...combinators) => {
    const rule = createRule({ combinators })

    expect(analyzeAngularStyleBoundaries([rule], emulated).boundaries).toEqual([])
  })

  it('preserves multiple boundaries in authored source order', () => {
    const rule = createRule({
      pseudos: [createPseudo('host'), createPseudo('ng-deep', 'pseudo-element', undefined, 160)],
      combinators: [
        createCombinator('>', 120),
        createCombinator('>', 121),
        createCombinator('>', 122),
        createCombinator('/deep/', 140),
      ],
    })

    expect(
      analyzeAngularStyleBoundaries([rule], emulated).boundaries.map(({ kind, location }) => [
        kind,
        location.range.start.offset,
      ]),
    ).toEqual([
      ['host', 100],
      ['deep', 120],
      ['deep', 140],
      ['deep', 160],
    ])
  })

  it('excludes boundary syntax inside pseudo arguments', () => {
    const rule = createRule({
      pseudos: [
        createPseudo('is', 'pseudo-class', ':host >>> ::ng-deep'),
        createPseudo('host', 'pseudo-class', undefined, 104),
        createPseudo('ng-deep', 'pseudo-element', undefined, 114),
      ],
      combinators: [
        createCombinator('>', 110),
        createCombinator('>', 111),
        createCombinator('>', 112),
      ],
    })

    expect(analyzeAngularStyleBoundaries([rule], emulated).boundaries).toEqual([])
  })

  it('ignores inherited selectors', () => {
    const rule: StyleRule = {
      ...createRule({ pseudos: [createPseudo('host')] }),
      selectorOrigin: 'inherited',
    }

    expect(analyzeAngularStyleBoundaries([rule], emulated).boundaries).toEqual([])
  })

  it('handles absent selector syntax evidence', () => {
    expect(analyzeAngularStyleBoundaries([createRule()], emulated)).toEqual({
      boundaries: [],
      scopeAttributes: [],
    })
  })

  it('handles empty rule collections', () => {
    expect(analyzeAngularStyleBoundaries([], emulated)).toEqual({
      boundaries: [],
      scopeAttributes: [],
    })
  })
})
