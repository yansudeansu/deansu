import type {
  SelectorPseudo,
  SourceLocation,
  StyleRule,
  StyleScope,
  StyleSelector,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeSvelteStyleBoundaries, svelteSelectorArgumentPseudos } from '../src/index.js'

function location(start: number, end: number, uri = 'file:///Example.svelte'): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

const owner = location(0, 1000)
const scopes: readonly StyleScope[] = [{ kind: 'component', owner }]

function createPseudo(
  name: string,
  argument: string | undefined,
  start = 100,
  kind: SelectorPseudo['kind'] = 'pseudo-class',
): SelectorPseudo {
  const prefix = kind === 'pseudo-class' ? ':' : '::'
  const nameEnd = start + prefix.length + name.length

  if (argument === undefined) {
    return {
      name,
      kind,
      location: location(start, nameEnd),
    }
  }

  const argumentStart = nameEnd + 1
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

function createSelector(
  text: string,
  start = 100,
  pseudos?: readonly SelectorPseudo[],
): StyleSelector {
  return {
    text,
    location: location(start, start + text.length),
    provenance: { kind: 'authored' },
    ...(pseudos !== undefined ? { pseudos } : {}),
  }
}

function createRule(
  selectors: readonly StyleSelector[],
  overrides: Partial<StyleRule> = {},
): StyleRule {
  return {
    selectors,
    selectorOrigin: 'authored',
    declarations: [],
    conditions: [],
    scopes,
    location: location(100, 900),
    provenance: { kind: 'authored' },
    ...overrides,
  }
}

function createGlobalBlock(start = 100): StyleSelector {
  return createSelector(':global', start, [createPseudo('global', undefined, start)])
}

describe('svelteSelectorArgumentPseudos', () => {
  it('exposes immutable styling grammar configuration', () => {
    expect(svelteSelectorArgumentPseudos).toEqual(['global'])
    expect(Object.isFrozen(svelteSelectorArgumentPseudos)).toBe(true)
  })
})

describe('analyzeSvelteStyleBoundaries', () => {
  it('returns empty findings without rules', () => {
    expect(analyzeSvelteStyleBoundaries([], scopes)).toEqual({
      boundaries: [],
      scopeAttributes: [],
    })
  })

  it('does not infer boundaries for ordinary selectors', () => {
    const rule = createRule([createSelector('.card')])

    expect(analyzeSvelteStyleBoundaries([rule], scopes)).toEqual({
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
    'does not infer boundaries without component scope: %j',
    (...unscoped) => {
      const selector = createSelector(':global(.card)', 100, [createPseudo('global', '.card')])

      expect(analyzeSvelteStyleBoundaries([createRule([selector])], unscoped)).toEqual({
        boundaries: [],
        scopeAttributes: [],
      })
    },
  )

  it('interprets functional global selectors', () => {
    const pseudo = createPseudo('global', '.theme')
    const selector = createSelector(':global(.theme)', 100, [pseudo])

    expect(analyzeSvelteStyleBoundaries([createRule([selector])], scopes)).toEqual({
      boundaries: [
        {
          kind: 'global',
          framework: 'svelte',
          selectorLocation: selector.location,
          location: pseudo.location,
          owner,
          argumentLocation: pseudo.argument?.location,
          evidence: {
            kind: 'inferred',
            reason: expect.any(String),
            locations: [owner, pseudo.location, pseudo.argument?.location],
          },
        },
      ],
      scopeAttributes: [],
    })
  })

  it('limits mixed selector boundaries to the global argument', () => {
    const pseudo = createPseudo('global', '.icon', 106)
    const selector = createSelector('.card :global(.icon)', 100, [pseudo])

    const result = analyzeSvelteStyleBoundaries([createRule([selector])], scopes)

    expect(result.boundaries).toMatchObject([
      {
        selectorLocation: selector.location,
        location: pseudo.location,
        argumentLocation: location(114, 119),
      },
    ])
  })

  it('preserves multiple functional boundaries in source order', () => {
    const first = createPseudo('global', '.a', 100)
    const second = createPseudo('global', '.b', 112)
    const selector = createSelector(':global(.a) :global(.b)', 100, [first, second])

    const result = analyzeSvelteStyleBoundaries([createRule([selector])], scopes)

    expect(result.boundaries.map(({ location }) => location)).toEqual([
      first.location,
      second.location,
    ])
  })

  it('preserves functional boundaries across selector lists', () => {
    const first = createSelector(':global(.a)', 100, [createPseudo('global', '.a', 100)])
    const second = createSelector(':global(.b)', 113, [createPseudo('global', '.b', 113)])

    const result = analyzeSvelteStyleBoundaries([createRule([first, second])], scopes)

    expect(result.boundaries.map(({ selectorLocation }) => selectorLocation)).toEqual([
      first.location,
      second.location,
    ])
  })

  it.each([
    ['global', '', 'pseudo-class'],
    ['global', '   ', 'pseudo-class'],
    ['global', '.card', 'pseudo-element'],
    ['deep', '.card', 'pseudo-class'],
    ['v-global', '.card', 'pseudo-class'],
    ['host', '.card', 'pseudo-class'],
  ] as const)('ignores unsupported boundary syntax: %s (%j, %s)', (name, argument, kind) => {
    const pseudo = createPseudo(name, argument, 100, kind)
    const selector = createSelector('.example', 100, [pseudo])

    expect(analyzeSvelteStyleBoundaries([createRule([selector])], scopes).boundaries).toEqual([])
  })

  it('does not interpret global pseudos nested inside other pseudo arguments', () => {
    const outer = createPseudo('is', ':global(.icon)', 100)
    const inner = createPseudo('global', '.icon', 104)
    const selector = createSelector(':is(:global(.icon))', 100, [outer, inner])

    expect(analyzeSvelteStyleBoundaries([createRule([selector])], scopes).boundaries).toEqual([])
  })

  it('does not duplicate inherited selector records', () => {
    const selector = createSelector(':global(.card)', 100, [createPseudo('global', '.card')])

    const authored = createRule([selector])
    const inherited = createRule([selector], {
      selectorOrigin: 'inherited',
    })

    expect(analyzeSvelteStyleBoundaries([authored, inherited], scopes).boundaries).toHaveLength(1)
  })

  it('discovers standalone global blocks without inventing arguments', () => {
    const selector = createGlobalBlock()
    const result = analyzeSvelteStyleBoundaries([createRule([selector])], scopes)

    expect(result.boundaries).toEqual([
      {
        kind: 'global',
        framework: 'svelte',
        selectorLocation: selector.location,
        location: selector.location,
        owner,
        evidence: {
          kind: 'inferred',
          reason: expect.any(String),
          locations: [owner, selector.location],
        },
      },
    ])
  })

  it('does not interpret ambiguous argumentless global selectors', () => {
    const selector = createSelector('.card :global', 100, [createPseudo('global', undefined, 106)])

    expect(analyzeSvelteStyleBoundaries([createRule([selector])], scopes).boundaries).toEqual([])
  })

  it('does not interpret global blocks within selector lists', () => {
    const rule = createRule([createGlobalBlock(), createSelector('.card', 109)])

    expect(analyzeSvelteStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })

  it('interprets discoverable selectors within global blocks', () => {
    const block = createGlobalBlock()
    const child = createSelector('& .theme', 120)
    const parentRule = createRule([block])
    const childRule = createRule([child], {
      nesting: [{ selectors: [block], location: parentRule.location }],
    })

    const result = analyzeSvelteStyleBoundaries([parentRule, childRule], scopes)

    expect(result.boundaries).toHaveLength(2)
    expect(result.boundaries[1]).toEqual({
      kind: 'global',
      framework: 'svelte',
      selectorLocation: child.location,
      location: block.location,
      owner,
      argumentLocation: child.location,
      evidence: {
        kind: 'inferred',
        reason: expect.any(String),
        locations: [owner, block.location, child.location],
      },
    })
  })

  it('retains global boundaries through additional nesting levels', () => {
    const block = createGlobalBlock()
    const parent = createSelector('& .theme', 120)
    const child = createSelector('& .icon', 140)

    const rule = createRule([child], {
      nesting: [
        { selectors: [block], location: location(100, 500) },
        { selectors: [parent], location: location(120, 400) },
      ],
    })

    expect(analyzeSvelteStyleBoundaries([rule], scopes).boundaries).toMatchObject([
      {
        location: block.location,
        selectorLocation: child.location,
        argumentLocation: child.location,
      },
    ])
  })

  it('uses the nearest enclosing global block', () => {
    const outer = createGlobalBlock(100)
    const inner = createGlobalBlock(120)
    const child = createSelector('& .icon', 140)

    const rule = createRule([child], {
      nesting: [
        { selectors: [outer], location: location(100, 500) },
        { selectors: [inner], location: location(120, 400) },
      ],
    })

    expect(analyzeSvelteStyleBoundaries([rule], scopes).boundaries).toMatchObject([
      { location: inner.location },
    ])
  })

  it('does not duplicate functional boundaries within global blocks', () => {
    const block = createGlobalBlock()
    const child = createSelector('& :global(.icon)', 120, [createPseudo('global', '.icon', 122)])

    const rule = createRule([child], {
      nesting: [{ selectors: [block], location: location(100, 500) }],
    })

    expect(analyzeSvelteStyleBoundaries([rule], scopes).boundaries).toMatchObject([
      {
        location: block.location,
        argumentLocation: child.location,
      },
    ])
  })

  it('does not infer global boundaries from ordinary nesting', () => {
    const parent = createSelector('.card')
    const child = createSelector('& .icon', 120)

    const rule = createRule([child], {
      nesting: [{ selectors: [parent], location: location(100, 500) }],
    })

    expect(analyzeSvelteStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })

  it('ignores ambiguous enclosing selector lists', () => {
    const block = createGlobalBlock()
    const parent = createSelector('.card', 109)
    const child = createSelector('& .icon', 120)

    const rule = createRule([child], {
      nesting: [
        {
          selectors: [block, parent],
          location: location(100, 500),
        },
      ],
    })

    expect(analyzeSvelteStyleBoundaries([rule], scopes).boundaries).toEqual([])
  })
})
