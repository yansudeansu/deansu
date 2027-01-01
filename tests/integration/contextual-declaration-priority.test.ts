import type { SourceDocument, StyleRule } from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import { expectEducationalReferences } from './helpers/fixture-educational-references.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { explainContextualContribution } from '../../packages/core/src/contextual-contribution-explanation.js'
import { formatContextualExplanationEnglish } from '../../packages/core/src/contextual-explanation-english.js'
import { explainContextualPriority } from '../../packages/core/src/contextual-priority-explanation.js'
import { isContextualExplanationFamily } from '../../packages/core/src/contextual-explanation.js'
import { evaluateDeclarationContribution } from '../../packages/core/src/declaration-contribution.js'
import { analyzeContextualPriority, rank } from './helpers/fixture-contextual-priority.js'

const root = 'file:///tests/fixtures/projects/contextual-priority/'

describe('Project contextual declaration priority', () => {
  it.each([
    ['.card { color: red } .card { color: blue }', 'blue', 'source-order'],
    ['#example { color: red } .card { color: blue }', 'red', 'specificity'],
    ['.card { color: red !important } #example { color: blue }', 'red', 'importance'],
  ])('establishes priority for %s', async (css, value, reason) => {
    const result = await rank(css)

    expect(result.status).toBe('established')
    expect(result.orderEstablished).toBe(true)
    expect(result.leading?.kind).toBe('stylesheet')
    expect(result.leading?.declaration.value.trim()).toBe(value)
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.reason).toBe(reason)
  })

  it('uses the strongest established selector in a selector list', async () => {
    const result = await rank('.card, #example { color: red } .card { color: blue }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(
      result.leading?.kind === 'stylesheet' ? result.leading.selector.specificity : undefined,
    ).toEqual([1, 0, 0])
    expect(
      result.leading?.kind === 'stylesheet' ? result.leading.selectorApplicability : undefined,
    ).toHaveLength(2)
    expect(result.lowerPriority).toHaveLength(1)
  })

  it('retains independently excluded selector alternatives', async () => {
    const result = await rank('.card, .missing { color: red }')

    expect(result.status).toBe('established')
    expect(
      result.leading?.kind === 'stylesheet'
        ? result.leading.selectorApplicability.map(({ outcome }) => outcome)
        : undefined,
    ).toEqual(['match', 'no-match'])
  })

  it('does not treat a conditional selector of the leading declaration as a competing declaration', async () => {
    const result = await rank('.card, #example:hover { color: red }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(
      result.leading?.kind === 'stylesheet'
        ? result.leading.selectorApplicability.map(({ outcome }) => outcome)
        : undefined,
    ).toEqual(['match', 'conditional'])
  })

  it('preserves a conditional alternative that could change the winning declaration', async () => {
    const result = await rank('.card, #example:hover { color: red } .card { color: blue }')

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.conditional).toHaveLength(1)
  })

  it('preserves a winner against a weaker conditional competitor', async () => {
    const result = await rank('.card { color: red !important } #example:hover { color: blue }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
  })

  it('preserves a stronger conditional competitor', async () => {
    const result = await rank('.card { color: red } #example:hover { color: blue }')

    expect(result.status).toBe('conditional')
    expect(result.conditional).toHaveLength(1)
  })

  it('distinguishes repeated stylesheet occurrences', async () => {
    const result = await rank(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./style.css">',
    )

    expect(result.status).toBe('established')
    expect(result.lowerPriority).toHaveLength(1)

    const earlier = result.lowerPriority[0]?.candidate

    expect(result.leading?.sourceKey).toBe(earlier?.sourceKey)
    expect(result.leading?.key).not.toBe(earlier?.key)
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it('preserves authored ordering across embedded and external stylesheets', async () => {
    const result = await rank(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><style>.card { color: blue }</style>',
    )

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.leading?.declaration.location.uri).toBe(root + 'index.html')
    expect(result.lowerPriority[0]?.candidate.declaration.location.uri).toBe(root + 'style.css')
  })

  it('does not establish a winner with incomplete stylesheet ordering', async () => {
    const result = await rank(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    expect(result.orderEstablished).toBe(false)
    expect(result.stylesheetOrder.status).toBe('incomplete')
    expect(result.stylesheetOrder.limitations.map(({ reason }) => reason)).toEqual([
      'root-interpretation-unavailable',
    ])
    expect(result.orderLimitations).toEqual([])
    expect(result.status).not.toBe('established')
  })

  it('ranks supported shorthand competitors without expanding their values', async () => {
    const result = await rank('.card { margin-left: 1px; margin: 2px }', 'margin-left')

    expect(result.status).toBe('established')
    expect(result.leading?.propertyRelationship).toBe('shorthand')
    expect(result.leading?.declaration.property).toBe('margin')
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it.each([
    {
      css: '@layer theme { .card { color: red } }',
      layers: ['theme'],
      important: false,
    },
    {
      css: '@layer { .card { color: red } }',
      layers: [null],
      important: false,
    },
    {
      css: '@layer theme { @layer components { .card { color: red } } }',
      layers: ['theme', 'components'],
      important: false,
    },
    {
      css: '@layer reset, theme; @layer theme { .card { color: red } }',
      layers: ['theme'],
      important: false,
    },
    {
      css: '@layer theme { .card { color: red !important } }',
      layers: ['theme'],
      important: true,
    },
    {
      css: '@layer theme { .card:hover { color: red } }',
      layers: ['theme'],
      important: false,
    },
  ])(
    'does not establish priority for unsupported cascade layers in $css',
    async ({ css, layers, important }) => {
      const result = await rank(`${css} .card { color: blue }`)

      expect(result.orderEstablished).toBe(true)
      expect(result.status).toBe('unsupported')
      expect(result.leading?.declaration.value.trim()).toBe('blue')
      expect(result.lowerPriority).toEqual([])
      expect(result.conditional).toEqual([])
      expect(result.uncertain).toEqual([])
      expect(result.unsupported).toHaveLength(1)

      const candidate = result.unsupported[0]

      if (candidate?.kind !== 'stylesheet') {
        throw new Error('Expected unsupported layered stylesheet declaration')
      }

      expect(candidate.declaration.value.trim()).toBe('red')
      expect(candidate.declaration.important).toBe(important)
      expect(candidate.rule.layers?.map(({ name }) => name)).toEqual(layers)
    },
  )

  it('does not establish a winner between competing cascade layers', async () => {
    const result = await rank(`
      @layer reset, theme;
      @layer theme { .card { color: red !important } }
      @layer reset { #example { color: blue !important } }
    `)

    expect(result.orderEstablished).toBe(true)
    expect(result.status).toBe('unsupported')
    expect(result.leading).toBeUndefined()
    expect(result.lowerPriority).toEqual([])
    expect(result.unsupported).toHaveLength(2)
    expect(result.unsupported.map(({ declaration }) => declaration.value.trim())).toEqual([
      'red',
      'blue',
    ])
  })

  it('excludes nonmatching layered declarations before evaluating priority', async () => {
    const result = await rank(
      '@layer theme { .missing { color: red !important } } .card { color: blue }',
    )

    expect(result.orderEstablished).toBe(true)
    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.unsupported).toEqual([])
    expect(result.uncertain).toEqual([])
    expect(result.lowerPriority).toEqual([])
    expect(result.excluded).toHaveLength(1)

    const candidate = result.excluded[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected excluded layered stylesheet declaration')
    }

    expect(candidate.applicability.outcome).toBe('no-match')
    expect(candidate.rule.layers?.map(({ name }) => name)).toEqual(['theme'])
    expect(candidate.declaration.important).toBe(true)
  })

  it('does not invalidate priority for unrelated layered properties', async () => {
    const result = await rank('@layer theme { .card { padding: 1rem } } .card { color: blue }')

    expect(result.orderEstablished).toBe(true)
    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.unsupported).toEqual([])
    expect(result.uncertain).toEqual([])
    expect(result.excluded).toEqual([])
    expect(result.lowerPriority).toEqual([])
  })

  it('retains nonmatching declarations for explanations', async () => {
    const result = await rank('.missing { color: red }')

    expect(result.status).toBe('empty')
    expect(result.leading).toBeUndefined()
    expect(result.excluded).toHaveLength(1)
  })
})

describe('Contextual nested declaration priority', () => {
  it.each([
    ['.card { & { color: red } } .card { color: blue }', 'blue', 'source-order'],
    ['.card { color: red } .card { & { color: blue } }', 'blue', 'source-order'],
    ['.card { &#example { color: red } } #example { color: blue }', 'red', 'specificity'],
    ['body { > .card { color: red } } .card { color: blue }', 'red', 'specificity'],
    ['body { .card { color: red } } .card { color: blue }', 'red', 'specificity'],
    ['.card { & { color: red !important } } #example { color: blue }', 'red', 'importance'],
    ['.card { & { color: red } } .card { color: blue !important }', 'blue', 'importance'],
    ['body { .card { &#example { color: red } } } #example { color: blue }', 'red', 'specificity'],
  ])('establishes nested declaration priority for %s', async (css, value, reason) => {
    const result = await rank(css)

    expect(result.status).toBe('established')
    expect(result.orderEstablished).toBe(true)
    expect(result.leading?.declaration.value.trim()).toBe(value)
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.reason).toBe(reason)
  })

  it('preserves maximum specificity across enclosing selector alternatives', async () => {
    const result = await rank('.card, #missing { & { color: red } } .card { color: blue }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(
      result.leading?.kind === 'stylesheet' ? result.leading.selector.specificity : undefined,
    ).toEqual([1, 0, 0])
    expect(result.lowerPriority[0]?.reason).toBe('specificity')
  })

  it('excludes declarations with nonmatching enclosing selectors', async () => {
    const result = await rank('.missing { &.card { color: red } } .card { color: blue }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.excluded).toHaveLength(1)
    expect(result.excluded[0]?.declaration.value.trim()).toBe('red')
    expect(result.lowerPriority).toHaveLength(0)
  })

  it('preserves stronger conditional nested competitors', async () => {
    const result = await rank('.card { color: red; &:hover { color: blue } }')

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
    expect(result.conditional[0]?.declaration.value.trim()).toBe('blue')
  })

  it('preserves an important winner against a weaker conditional nested declaration', async () => {
    const result = await rank('.card { color: red !important; &:hover { color: blue } }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
  })

  it.each([
    ['.card { & { color: red } }', 'color: blue', 'blue', 'inline-precedence'],
    ['.card { & { color: red !important } }', 'color: blue', 'red', 'importance'],
    [
      '.card { & { color: red !important } }',
      'color: blue !important',
      'blue',
      'inline-precedence',
    ],
  ])('compares nested stylesheet %s with inline %s', async (css, inlineStyle, value, reason) => {
    const result = await rank(css, 'color', undefined, [], inlineStyle)

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe(value)
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.reason).toBe(reason)
  })

  it('preserves shorthand competition in nested declarations', async () => {
    const result = await rank('.card { margin-left: 10px; & { margin: 20px } }', 'margin-left')

    expect(result.status).toBe('established')
    expect(result.leading?.propertyRelationship).toBe('shorthand')
    expect(result.leading?.declaration.property).toBe('margin')
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it.each([
    '.card { &:focus { color: red } }',
    '.card, .missing:focus { & { color: red } }',
    '@layer theme { .card { & { color: red } } }',
  ])('preserves unsupported nested priority for %s', async (css) => {
    const result = await rank(`${css} .card { color: blue }`)

    expect(result.status).toBe('unsupported')
    expect(result.unsupported).toHaveLength(1)
    expect(result.unsupported[0]?.declaration.value.trim()).toBe('red')
  })

  it.each([
    '@scope (.card) { & { color: red } }',
    '@scope (.card) { .card { & { color: red } } }',
    '.card { @scope (&) { & { color: red } } }',
    '.card { @scope (&) { .card { & { color: red } } } }',
  ])('does not establish nested priority within CSS scope %s', async (css) => {
    const result = await rank(`${css} .card { color: blue }`)

    expect(['uncertain', 'unsupported']).toContain(result.status)
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority).toHaveLength(0)

    const unresolved = [...result.uncertain, ...result.unsupported]

    expect(unresolved).toHaveLength(1)
    expect(unresolved[0]?.declaration.value.trim()).toBe('red')
  })

  it('establishes priority for supported inherited declaration groups', async () => {
    const result = await rank('.card { & { color: red } color: blue; }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.candidate.declaration.value.trim()).toBe('red')
    expect(result.unsupported).toHaveLength(0)
    expect(result.uncertain).toHaveLength(0)

    const leading = result.leading

    if (leading?.kind !== 'stylesheet') {
      throw new Error('Expected inherited stylesheet declaration')
    }

    expect(leading.rule.selectorOrigin).toBe('inherited')
    expect(leading.selector.text).toBe('.card')
    expect(leading.selector.specificity).toEqual([0, 1, 0])
    expect(leading.ruleIndex).toBe(2)
    expect(leading.declarationIndex).toBe(0)

    const previous = result.lowerPriority[0]?.candidate

    if (previous?.kind !== 'stylesheet') {
      throw new Error('Expected nested stylesheet declaration')
    }

    expect(previous.rule.selectorOrigin).toBe('authored')
    expect(previous.selector.text).toBe('&')
    expect(previous.ruleIndex).toBe(1)
    expect(previous.declarationIndex).toBe(0)
  })

  it('preserves source ordering across multiple inherited declaration groups', async () => {
    const result = await rank(`
.card {
  color: red;
  & { color: blue; }
  color: green;
  & { color: purple; }
  color: orange;
}
`)

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('orange')
    expect(result.lowerPriority.map(({ candidate }) => candidate.declaration.value.trim())).toEqual(
      ['purple', 'green', 'blue', 'red'],
    )

    const candidates = [result.leading, ...result.lowerPriority.map(({ candidate }) => candidate)]

    expect(
      candidates.map((candidate) =>
        candidate?.kind === 'stylesheet' ? candidate.ruleIndex : undefined,
      ),
    ).toEqual([4, 3, 2, 1, 0])

    expect(
      candidates.map((candidate) =>
        candidate?.kind === 'stylesheet' ? candidate.rule.selectorOrigin : undefined,
      ),
    ).toEqual(['inherited', 'authored', 'inherited', 'authored', 'authored'])

    expect(new Set(candidates.map((candidate) => candidate?.key)).size).toBe(5)
    expect(new Set(candidates.map((candidate) => candidate?.sourceKey)).size).toBe(5)
  })

  it('preserves declaration ordering within an inherited group', async () => {
    const result = await rank(`
.card {
  & { color: red; }
  color: blue;
  color: green;
}
`)

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('green')
    expect(result.lowerPriority.map(({ candidate }) => candidate.declaration.value.trim())).toEqual(
      ['blue', 'red'],
    )

    const leading = result.leading
    const previous = result.lowerPriority[0]?.candidate

    if (leading?.kind !== 'stylesheet' || previous?.kind !== 'stylesheet') {
      throw new Error('Expected inherited stylesheet declarations')
    }

    expect(leading.rule.selectorOrigin).toBe('inherited')
    expect(previous.rule.selectorOrigin).toBe('inherited')
    expect(leading.ruleIndex).toBe(previous.ruleIndex)
    expect(leading.declarationIndex).toBe(1)
    expect(previous.declarationIndex).toBe(0)
  })

  it.each([
    {
      css: '.card { & { color: red } color: blue; } .card { color: green }',
      expected: 'green',
    },
    {
      css: '.card { color: red } .card { & { color: blue } color: green; }',
      expected: 'green',
    },
    {
      css: '.card { &.card { color: red } color: blue; }',
      expected: 'red',
    },
    {
      css: '.card { & { color: red !important } color: blue; }',
      expected: 'red',
    },
    {
      css: '.card { &.card { color: red } color: blue !important; }',
      expected: 'blue',
    },
    {
      css: '.card { & { & { color: red } color: blue; } color: green; }',
      expected: 'green',
    },
  ])('preserves inherited group priority for $css', async ({ css, expected }) => {
    const result = await rank(css)

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe(expected)
    expect(result.unsupported).toHaveLength(0)
    expect(result.uncertain).toHaveLength(0)
  })

  it.each([
    { header: '@media print', kind: 'media' },
    { header: '@supports (display: grid)', kind: 'supports' },
    { header: '@container card (width > 30rem)', kind: 'container' },
  ])('preserves inherited declaration conditions for $header', async ({ header, kind }) => {
    const result = await rank(`.card { color: red; ${header} { color: blue; } }`)

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
    expect(result.lowerPriority).toHaveLength(0)

    const candidate = result.conditional[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected conditional inherited stylesheet declaration')
    }

    expect(candidate.declaration.value.trim()).toBe('blue')
    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.applicability.selectorMatch).toBe('match')
    expect(candidate.applicability.outcome).toBe('conditional')
    expect(candidate.rule.conditions.map(({ kind }) => kind)).toEqual([kind])
    expect(candidate.applicability.conditions).toEqual(candidate.rule.conditions)
  })

  it('preserves combined conditions for inherited declarations', async () => {
    const result = await rank(`
.card {
  color: red;

  @media print {
    @supports (display: grid) {
      @container card (width > 30rem) {
        color: blue;
      }
    }
  }
}
`)

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)

    const candidate = result.conditional[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected conditional inherited stylesheet declaration')
    }

    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.declaration.value.trim()).toBe('blue')
    expect(candidate.applicability.conditions.map(({ kind }) => kind)).toEqual([
      'media',
      'supports',
      'container',
    ])
  })

  it('combines stylesheet activation with inherited rule conditions', async () => {
    const result = await rank(
      '.card { @supports (display: grid) { color: blue; } }',
      'color',
      '<style>.card { color: red }</style><link rel="stylesheet" href="./style.css" media="print">',
    )

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)

    const candidate = result.conditional[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected conditional inherited stylesheet declaration')
    }

    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.applicability.activation).toBe('conditional')
    expect(candidate.rule.conditions).toHaveLength(1)
    expect(candidate.applicability.conditions.map(({ kind }) => kind)).toEqual([
      'media',
      'supports',
    ])
  })

  it('preserves conditional enclosing selectors for inherited declarations', async () => {
    const result = await rank(
      '.card { color: red } .card:hover { & { padding: 1rem } color: blue; }',
    )

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
    expect(result.lowerPriority).toHaveLength(0)

    const candidate = result.conditional[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected conditional inherited stylesheet declaration')
    }

    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.selector.text).toBe('.card:hover')
    expect(candidate.applicability.selectorMatch).toBe('conditional')
    expect(candidate.declaration.value.trim()).toBe('blue')
  })

  it('preserves an important winner against a weaker conditional inherited declaration', async () => {
    const result = await rank('.card { color: red !important; @media print { color: blue; } }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
    expect(result.conditional[0]?.declaration.value.trim()).toBe('blue')
  })

  it('distinguishes inherited selector specificity from explicit nesting specificity', async () => {
    const result = await rank('.card, #missing { & { color: red } color: blue; }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.reason).toBe('specificity')

    const leading = result.leading
    const inherited = result.lowerPriority[0]?.candidate

    if (leading?.kind !== 'stylesheet' || inherited?.kind !== 'stylesheet') {
      throw new Error('Expected nested and inherited stylesheet declarations')
    }

    expect(leading.selector.text).toBe('&')
    expect(leading.selector.specificity).toEqual([1, 0, 0])
    expect(inherited.rule.selectorOrigin).toBe('inherited')
    expect(inherited.declaration.value.trim()).toBe('blue')
    expect(inherited.selector.text).toBe('.card')
    expect(inherited.selector.specificity).toEqual([0, 1, 0])
    expect(inherited.selectorApplicability.map(({ outcome }) => outcome)).toEqual([
      'match',
      'no-match',
    ])
  })

  it.each([
    '@scope (.card) { .card { & { padding: 1rem } color: red; } }',
    '.card { @scope (&) { .card { & { padding: 1rem } color: red; } } }',
  ])('does not establish inherited priority within CSS scope %s', async (css) => {
    const result = await rank(`${css} .card { color: blue }`)

    expect(['uncertain', 'unsupported']).toContain(result.status)
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority).toHaveLength(0)

    const unresolved = [...result.uncertain, ...result.unsupported]

    expect(unresolved).toHaveLength(1)

    const candidate = unresolved[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected unresolved inherited stylesheet declaration')
    }

    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.declaration.value.trim()).toBe('red')
    expect(candidate.rule.scopes.some(({ kind }) => kind === 'css-scope')).toBe(true)
  })

  it.each([
    '@layer theme { .card { & { padding: 1rem } color: red; } }',
    '.card { @layer theme { color: red; } }',
  ])('preserves unsupported inherited layer priority for %s', async (css) => {
    const result = await rank(`${css} .card { color: blue }`)

    expect(result.status).toBe('unsupported')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority).toHaveLength(0)
    expect(result.unsupported).toHaveLength(1)

    const candidate = result.unsupported[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected unsupported inherited stylesheet declaration')
    }

    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.declaration.value.trim()).toBe('red')
    expect(candidate.rule.layers).toHaveLength(1)
  })

  it('excludes inherited declarations with nonmatching enclosing selectors', async () => {
    const result = await rank('.missing { & { padding: 1rem } color: red; } .card { color: blue }')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.excluded).toHaveLength(1)
    expect(result.lowerPriority).toHaveLength(0)

    const candidate = result.excluded[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected excluded inherited stylesheet declaration')
    }

    expect(candidate.rule.selectorOrigin).toBe('inherited')
    expect(candidate.declaration.value.trim()).toBe('red')
    expect(candidate.applicability.outcome).toBe('no-match')
  })

  it('does not confirm inherited priority with incomplete stylesheet ordering', async () => {
    const result = await rank(
      '.card { & { padding: 1rem } color: red; }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    expect(result.orderEstablished).toBe(false)
    expect(result.status).toBe('uncertain')
    expect(result.leading?.declaration.value.trim()).toBe('red')

    const leading = result.leading

    if (leading?.kind !== 'stylesheet') {
      throw new Error('Expected provisional inherited stylesheet declaration')
    }

    expect(leading.rule.selectorOrigin).toBe('inherited')
  })

  it('preserves unsupported inherited declaration groups', async () => {
    const result = await rank(
      '.card:focus { & { padding: 1rem } color: blue; } .card { color: red }',
    )

    expect(result.status).toBe('unsupported')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.unsupported).toHaveLength(1)
    expect(result.unsupported[0]?.declaration.value.trim()).toBe('blue')
  })

  it('does not confirm nested priority with incomplete stylesheet ordering', async () => {
    const result = await rank(
      '.card { & { color: red } }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    expect(result.orderEstablished).toBe(false)
    expect(result.status).toBe('uncertain')
    expect(result.leading?.declaration.value.trim()).toBe('red')
  })
})

function importedStylesheet(name: string, content: string): SourceDocument {
  return {
    uri: root + name,
    languageId: 'css',
    content,
  }
}

describe('Contextual import priority and activation', () => {
  it('ranks an importing stylesheet after its imported declarations', async () => {
    const result = await rank('@import "./base.css"; .card { color: blue }', 'color', undefined, [
      importedStylesheet('base.css', '.card { color: red }'),
    ])

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority[0]?.candidate.declaration.location.uri).toBe(root + 'base.css')
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it('preserves nested import expansion order', async () => {
    const result = await rank('@import "./middle.css"; .card { color: blue }', 'color', undefined, [
      importedStylesheet('middle.css', '@import "./base.css"; .card { color: green }'),
      importedStylesheet('base.css', '.card { color: red }'),
    ])

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority.map(({ candidate }) => candidate.declaration.value.trim())).toEqual(
      ['green', 'red'],
    )
  })

  it('preserves repeated imports as separate declaration occurrences', async () => {
    const result = await rank('@import "./base.css"; @import "./base.css";', 'color', undefined, [
      importedStylesheet('base.css', '.card { color: red }'),
    ])

    expect(result.status).toBe('established')
    expect(result.lowerPriority).toHaveLength(1)

    const earlier = result.lowerPriority[0]?.candidate

    expect(result.leading?.sourceKey).toBe(earlier?.sourceKey)
    expect(result.leading?.key).not.toBe(earlier?.key)
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it('does not report an empty result when an import is unresolved', async () => {
    const result = await rank('@import "./missing.css";')

    expect(result.orderEstablished).toBe(false)
    expect(result.stylesheetOrder.status).toBe('incomplete')
    expect(result.stylesheetOrder.limitations.map(({ reason }) => reason)).toEqual([
      'imported-interpretation-unavailable',
    ])
    expect(result.orderLimitations).toEqual([])
    expect(result.status).toBe('uncertain')
    expect(result.leading).toBeUndefined()
  })

  it('preserves uncertainty for unsupported conditional imports', async () => {
    const result = await rank(
      '@import "./base.css" screen; .card { color: blue }',
      'color',
      undefined,
      [importedStylesheet('base.css', '.card { color: red }')],
    )

    expect(result.orderEstablished).toBe(false)
    expect(result.stylesheetOrder.status).toBe('incomplete')
    expect(result.stylesheetOrder.limitations.map(({ reason }) => reason)).toEqual([
      'import-unsupported',
    ])
    expect(result.orderLimitations).toEqual([])
    expect(result.status).not.toBe('established')
  })

  it('preserves conditional activation of an external stylesheet', async () => {
    const result = await rank(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css" media="print">',
    )

    expect(result.status).toBe('conditional')
    expect(result.leading).toBeUndefined()
    expect(result.conditional).toHaveLength(1)
    expect(
      result.conditional[0]?.kind === 'stylesheet'
        ? result.conditional[0].applicability.conditions
        : undefined,
    ).toHaveLength(1)
  })

  it('preserves stylesheet activation through imported occurrences', async () => {
    const result = await rank(
      '@import "./base.css";',
      'color',
      '<link rel="stylesheet" href="./style.css" media="print">',
      [importedStylesheet('base.css', '.card { color: red }')],
    )

    expect(result.status).toBe('conditional')
    expect(result.conditional).toHaveLength(1)
    expect(
      result.conditional[0]?.kind === 'stylesheet'
        ? result.conditional[0].applicability.conditions
        : undefined,
    ).toHaveLength(1)
  })

  it('preserves rule conditions independently of stylesheet activation', async () => {
    const result = await rank('.card { color: red } @media print { .card { color: blue } }')

    expect(result.status).toBe('conditional')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
    expect(
      result.conditional[0]?.kind === 'stylesheet'
        ? result.conditional[0].applicability.conditions
        : undefined,
    ).toHaveLength(1)
  })

  it('preserves an important winner against a conditional rule', async () => {
    const result = await rank(
      '.card { color: red !important } @media print { #example { color: blue } }',
    )

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
  })

  it('excludes declarations in disabled stylesheets', async () => {
    const result = await rank(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css" disabled>',
    )

    expect(result.leading).toBeUndefined()
    expect(result.excluded).toHaveLength(1)
    expect(
      result.excluded[0]?.kind === 'stylesheet'
        ? result.excluded[0].applicability.outcome
        : undefined,
    ).toBe('inactive')
  })
})

describe('Contextual conditional comparison evidence', () => {
  it.each([
    {
      css: '.card { color: red !important } #example:hover { color: blue }',
      couldOverride: false,
      reason: 'importance',
      status: 'established',
    },
    {
      css: '.card { color: red } #example:hover { color: blue !important }',
      couldOverride: true,
      reason: 'importance',
      status: 'conditional',
    },
    {
      css: '.card { color: red } #example:hover { color: blue }',
      couldOverride: true,
      reason: 'specificity',
      status: 'conditional',
    },
    {
      css: '#example { color: red } .card:hover { color: blue }',
      couldOverride: false,
      reason: 'specificity',
      status: 'established',
    },
    {
      css: ':where(.card):hover { color: blue } .card { color: red }',
      couldOverride: false,
      reason: 'source-order',
      status: 'established',
    },
    {
      css: '.card { color: red } :where(.card):hover { color: blue }',
      couldOverride: true,
      reason: 'source-order',
      status: 'conditional',
    },
  ])(
    'preserves $reason comparison evidence for $css',
    async ({ css, couldOverride, reason, status }) => {
      const result = await rank(css)

      expect(result.status).toBe(status)
      expect(result.orderEstablished).toBe(true)
      expect(result.leading?.declaration.value.trim()).toBe('red')
      expect(result.conditional).toHaveLength(1)
      expect(result.conditionalComparisons).toEqual([
        {
          candidate: result.conditional[0],
          couldOverride,
          reason,
        },
      ])
    },
  )

  it('preserves inline precedence against conditional stylesheet declarations', async () => {
    const result = await rank(
      '#example:hover { color: red }',
      'color',
      undefined,
      [],
      'color: blue',
    )

    expect(result.status).toBe('established')
    expect(result.leading?.kind).toBe('inline')
    expect(result.conditionalComparisons).toEqual([
      {
        candidate: result.conditional[0],
        couldOverride: false,
        reason: 'inline-precedence',
      },
    ])
  })

  it('preserves unresolved source order independently of authored order', async () => {
    const result = await rank(
      '.card { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css"><style>:where(.card):hover { color: blue }</style>',
    )

    expect(result.status).toBe('uncertain')
    expect(result.orderEstablished).toBe(false)
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.conditional).toHaveLength(1)
    expect(result.conditionalComparisons).toEqual([
      {
        candidate: result.conditional[0],
        couldOverride: true,
        reason: 'unresolved-source-order',
      },
    ])
  })

  it('preserves conditional evidence without an unconditional leading declaration', async () => {
    const result = await rank('.card:hover { color: red }')

    expect(result.status).toBe('conditional')
    expect(result.leading).toBeUndefined()
    expect(result.conditional).toHaveLength(1)
    expect(result.conditionalComparisons).toEqual([
      {
        candidate: result.conditional[0],
        couldOverride: true,
        reason: 'no-leading-declaration',
      },
    ])
  })

  it('distinguishes a conditional alternative of the leading declaration', async () => {
    const result = await rank('.card, #example:hover { color: red }')

    expect(result.status).toBe('established')
    expect(result.conditional).toHaveLength(1)
    expect(result.conditionalComparisons).toEqual([
      {
        candidate: result.conditional[0],
        couldOverride: false,
        reason: 'same-declaration',
      },
    ])
    expect(result.conditionalComparisons[0]?.candidate.key).toBe(result.leading?.key)
  })

  it('preserves independent comparisons before selector alternative consolidation', async () => {
    const result = await rank('#example { color: red } #example:hover, .card:hover { color: blue }')

    expect(result.status).toBe('conditional')
    expect(result.conditional).toHaveLength(1)
    expect(result.conditionalComparisons).toHaveLength(2)
    expect(
      result.conditionalComparisons.map(({ candidate, couldOverride, reason }) => ({
        selector: candidate.selector.text,
        couldOverride,
        reason,
      })),
    ).toEqual([
      {
        selector: '#example:hover',
        couldOverride: true,
        reason: 'specificity',
      },
      {
        selector: '.card:hover',
        couldOverride: false,
        reason: 'specificity',
      },
    ])
    expect(result.conditionalComparisons[0]?.candidate.key).toBe(
      result.conditionalComparisons[1]?.candidate.key,
    )
  })

  it('preserves independent comparisons across repeated stylesheet occurrences', async () => {
    const result = await rank(
      '.card { color: red } #example:hover { color: blue }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./style.css">',
    )

    expect(result.status).toBe('conditional')
    expect(result.conditional).toHaveLength(2)
    expect(result.conditionalComparisons).toHaveLength(2)

    const [first, second] = result.conditionalComparisons

    if (!first || !second) {
      throw new Error('Expected comparisons for both stylesheet occurrences')
    }

    expect(first.candidate.sourceKey).toBe(second.candidate.sourceKey)
    expect(first.candidate.key).not.toBe(second.candidate.key)
    expect(first.candidate.occurrence.key).not.toBe(second.candidate.occurrence.key)
    expect(first.candidate.selector.location).toEqual(second.candidate.selector.location)
    expect(first.couldOverride).toBe(true)
    expect(second.couldOverride).toBe(true)
    expect(first.reason).toBe('specificity')
    expect(second.reason).toBe('specificity')
  })

  it('does not invent conditional comparisons for unconditional declarations', async () => {
    const result = await rank('.card { color: red }')

    expect(result.status).toBe('established')
    expect(result.conditional).toEqual([])
    expect(result.conditionalComparisons).toEqual([])
  })
})

describe('Contextual declaration consolidation', () => {
  it('consolidates multiple nonmatching selector alternatives', async () => {
    const result = await rank('.missing, #missing, article { color: red }')

    expect(result.status).toBe('empty')
    expect(result.excluded).toHaveLength(1)
    expect(
      result.excluded[0]?.kind === 'stylesheet'
        ? result.excluded[0].selectorApplicability
        : undefined,
    ).toHaveLength(3)
  })

  it('retains the strongest conditional selector and all alternatives', async () => {
    const result = await rank('.card:hover, #example:hover { color: red }')

    expect(result.status).toBe('conditional')
    expect(result.conditional).toHaveLength(1)
    expect(
      result.conditional[0]?.kind === 'stylesheet'
        ? result.conditional[0].selector.specificity
        : undefined,
    ).toEqual([1, 1, 0])
    expect(
      result.conditional[0]?.kind === 'stylesheet'
        ? result.conditional[0].selectorApplicability
        : undefined,
    ).toHaveLength(2)
  })

  it('does not consolidate distinct authored declarations', async () => {
    const result = await rank('.missing, #missing { color: red; color: blue }')

    expect(result.excluded).toHaveLength(2)
    expect(result.excluded[0]?.key).not.toBe(result.excluded[1]?.key)
  })

  it('does not establish an empty result with a missing stylesheet', async () => {
    const result = await rank(
      '.missing { color: red }',
      'color',
      '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
    )

    expect(result.status).toBe('uncertain')
    expect(result.excluded).toHaveLength(1)
  })
})

describe('Contextual shorthand and directional property evidence', () => {
  it.each([
    ['margin', 'margin-left', '20px'],
    ['padding', 'padding-top', '20px'],
    ['border', 'border-left-color', '1px solid red'],
    ['background', 'background-color', 'red'],
    ['gap', 'row-gap', '10px'],
    ['flex', 'flex-grow', '1'],
    ['inset', 'left', '0'],
  ])('recognizes %s as affecting %s', async (shorthand, property, value) => {
    const result = await rank(`.card { ${shorthand}: ${value}; }`, property)

    expect(result.status).toBe('established')
    expect(result.leading?.propertyRelationship).toBe('shorthand')
    expect(result.leading?.declaration.property).toBe(shorthand)
    expect(result.leading?.declaration.valueEvidence).toBe('grammar-matched')
  })

  it.each([
    ['margin-inline-start', 'margin-left'],
    ['margin-left', 'margin-inline-start'],
    ['margin-inline', 'margin-right'],
    ['margin', 'margin-block-start'],
    ['padding-block-end', 'padding-bottom'],
    ['inset-inline-start', 'left'],
    ['border-inline-start-color', 'border-left-color'],
    ['border-block-start-width', 'border-top-width'],
    ['border-inline-end-style', 'border-right-style'],
    ['inline-size', 'width'],
    ['block-size', 'height'],
    ['min-inline-size', 'min-width'],
    ['max-block-size', 'max-height'],
    ['border-start-start-radius', 'border-top-left-radius'],
  ])('preserves directional uncertainty between %s and %s', async (first, second) => {
    const values = first.endsWith('-color')
      ? ['red', 'blue']
      : first.endsWith('-style')
        ? ['solid', 'dashed']
        : ['10px', '20px']

    const result = await rank(`.card { ${first}: ${values[0]}; ${second}: ${values[1]}; }`, second)

    expect(result.status).toBe('unsupported')
    expect(result.unsupported).toHaveLength(1)
    expect(result.unsupported[0]?.propertyRelationship).toBe('overlapping')
  })

  it.each([
    ['margin-left', 'margin-right'],
    ['margin-inline-start', 'margin-inline-end'],
    ['padding-left', 'margin-left'],
    ['top', 'bottom'],
  ])('keeps independent properties %s and %s separate', async (first, second) => {
    const result = await rank(`.card { ${first}: 10px; ${second}: 20px; }`, second)

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.property).toBe(second)
    expect(result.unsupported).toHaveLength(0)
    expect(result.lowerPriority).toHaveLength(0)
  })

  it('retains the original shorthand declaration and source location', async () => {
    const result = await rank('.card { margin: 20px; }', 'margin-left')

    const candidate = result.leading

    expect(candidate?.declaration.property).toBe('margin')
    expect(candidate?.declaration.location.uri).toBe(root + 'style.css')
    expect(candidate?.declaration.value.trim()).toBe('20px')
  })

  it.each(['direction', 'unicode-bidi', '--custom'])(
    'does not treat all as affecting %s',
    async (property) => {
      const result = await rank('.card { all: unset; }', property)

      expect(result.status).toBe('empty')
      expect(result.unsupported).toHaveLength(0)
    },
  )

  it('retains all as an unresolved property-wide interaction', async () => {
    const result = await rank('.card { all: unset; }')

    expect(result.status).toBe('unsupported')
    expect(result.unsupported[0]?.propertyRelationship).toBe('overlapping')
  })
})

describe('Contextual shorthand priority with grammar evidence', () => {
  it.each([
    ['.card { margin: 20px; margin-left: 10px; }', 'margin-left', 'source-order'],
    ['.card { margin-left: 10px; margin: 20px; }', 'margin', 'source-order'],
    ['.card { margin: 20px !important; margin-left: 10px; }', 'margin', 'importance'],
    ['.card { margin: 20px; margin-left: 10px !important; }', 'margin-left', 'importance'],
    ['#example { margin: 20px; } .card { margin-left: 10px; }', 'margin', 'specificity'],
    ['#example { margin-left: 10px; } .card { margin: 20px; }', 'margin-left', 'specificity'],
  ])('ranks supported declarations in %s', async (css, winner, reason) => {
    const result = await rank(css, 'margin-left')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.property).toBe(winner)
    expect(result.lowerPriority[0]?.reason).toBe(reason)
  })

  it.each(['invalid', 'var(--spacing)', '1px 2px 3px 4px 5px'])(
    'preserves unsupported shorthand value %s',
    async (value) => {
      const result = await rank(`.card { margin-left: 10px; margin: ${value}; }`, 'margin-left')

      expect(result.status).toBe('unsupported')
      expect(result.unsupported[0]?.propertyRelationship).toBe('shorthand')
      expect(result.unsupported[0]?.priorityLimitations).toEqual(
        value === 'var(--spacing)' ? ['shorthand-value'] : ['shorthand-value', 'grammar-mismatch'],
      )
    },
  )

  it('does not confirm a grammar-mismatched direct declaration', async () => {
    const result = await rank('.card { color: red; color: not-a-color; }')

    expect(result.status).toBe('unsupported')
    expect(result.unsupported[0]?.declaration.valueEvidence).toBe('grammar-mismatch')
    expect(result.unsupported[0]?.priorityLimitations).toEqual(['grammar-mismatch'])
  })

  it('preserves authored shorthand values without computing longhand values', async () => {
    const result = await rank('.card { margin: 10px 20px 30px 40px; }', 'margin-left')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.property).toBe('margin')
    expect(result.leading?.declaration.value.trim()).toBe('10px 20px 30px 40px')
  })

  it('preserves conditional shorthand competition', async () => {
    const result = await rank(
      '.card { margin-left: 10px; } #example:hover { margin: 20px; }',
      'margin-left',
    )

    expect(result.status).toBe('conditional')
    expect(result.conditional[0]?.propertyRelationship).toBe('shorthand')
  })

  it('preserves an important longhand against a weaker conditional shorthand', async () => {
    const result = await rank(
      '.card { margin-left: 10px !important; } #example:hover { margin: 20px; }',
      'margin-left',
    )

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.property).toBe('margin-left')
  })
})

describe('Combined contextual declaration priority', () => {
  it.each([
    {
      inlineStyle: 'margin-left: 9px',
      winner: '5px',
      kind: 'stylesheet',
      reasons: [
        ['4px', 'specificity'],
        ['3.5px', 'specificity'],
        ['3px', 'specificity'],
        ['2px', 'specificity'],
        ['1px', 'specificity'],
        ['9px', 'importance'],
        ['6px', 'importance'],
      ],
    },
    {
      inlineStyle: 'margin-left: 9px !important',
      winner: '9px',
      kind: 'inline',
      reasons: [
        ['5px', 'inline-precedence'],
        ['4px', 'inline-precedence'],
        ['3.5px', 'inline-precedence'],
        ['3px', 'inline-precedence'],
        ['2px', 'inline-precedence'],
        ['1px', 'inline-precedence'],
        ['6px', 'importance'],
      ],
    },
  ])(
    'combines priority dimensions with $inlineStyle',
    async ({ inlineStyle, winner, kind, reasons }) => {
      const result = await rank(
        `
          @import './base.css';
          .card { margin-left: 2px !important; }
        `,
        'margin-left',
        `
          <link rel="stylesheet" href="./style.css">
          <style>
            .card { margin-left: 3px !important; }
            .card { margin-left: 3.5px !important; margin-left: 4px !important; }
            #example { margin-left: 5px !important; }
            #example { margin-left: 6px; }
            #example:hover { margin-left: 7px; }
            #missing { margin-left: 8px !important; }
          </style>
        `,
        [
          {
            uri: root + 'base.css',
            languageId: 'css',
            content: '.card { margin: 1px !important; }',
          },
        ],
        inlineStyle,
      )

      expect(result.status).toBe('established')
      expect(result.orderEstablished).toBe(true)
      expect(result.leading?.kind).toBe(kind)
      expect(result.leading?.declaration.value.trim()).toBe(winner)
      expect(result.uncertain).toEqual([])
      expect(result.unsupported).toEqual([])
      expect(result.unresolvedInlineStyles).toEqual([])

      expect(
        result.lowerPriority.map(({ candidate, reason }) => [
          candidate.declaration.value.trim(),
          reason,
        ]),
      ).toEqual(reasons)

      expect(result.conditional).toHaveLength(1)
      expect(result.conditional[0]?.declaration.value.trim()).toBe('7px')

      expect(result.excluded).toHaveLength(1)
      expect(result.excluded[0]?.declaration.value.trim()).toBe('8px')

      const imported = result.lowerPriority.find(
        ({ candidate }) => candidate.declaration.value.trim() === '1px',
      )?.candidate

      if (imported?.kind !== 'stylesheet') {
        throw new Error('Expected imported shorthand declaration')
      }

      expect(imported.propertyRelationship).toBe('shorthand')
      expect(imported.declaration.property).toBe('margin')
      expect(imported.declaration.location.uri).toBe(root + 'base.css')
      expect(imported.declaration.valueEvidence).toBe('grammar-matched')

      const candidates = [
        result.leading,
        ...result.lowerPriority.map(({ candidate }) => candidate),
        ...result.conditional,
        ...result.excluded,
      ]

      expect(candidates).toHaveLength(10)
      expect(new Set(candidates.map((candidate) => candidate?.key)).size).toBe(10)
    },
  )
})

describe('Incomplete contextual candidate discovery', () => {
  const unsupported = '@scope (.card) { color: red !important; }'
  const supported = '.card { color: blue; }'

  it.each([
    {
      name: 'external stylesheet',
      css: `${unsupported} ${supported}`,
      head: '<link rel="stylesheet" href="./style.css">',
      documents: [],
      incompleteKind: 'external',
      winnerUri: root + 'style.css',
    },
    {
      name: 'embedded stylesheet',
      css: '',
      head: `<style>${unsupported} ${supported}</style>`,
      documents: [],
      incompleteKind: 'embedded',
      winnerUri: root + 'index.html',
    },
    {
      name: 'imported stylesheet',
      css: `@import './base.css'; ${supported}`,
      head: '<link rel="stylesheet" href="./style.css">',
      documents: [
        {
          uri: root + 'base.css',
          languageId: 'css',
          content: unsupported,
        },
      ],
      incompleteKind: 'imported',
      winnerUri: root + 'style.css',
    },
    {
      name: 'transitively imported stylesheet',
      css: `@import './base.css'; ${supported}`,
      head: '<link rel="stylesheet" href="./style.css">',
      documents: [
        {
          uri: root + 'base.css',
          languageId: 'css',
          content: "@import './nested.css';",
        },
        {
          uri: root + 'nested.css',
          languageId: 'css',
          content: unsupported,
        },
      ],
      incompleteKind: 'imported',
      winnerUri: root + 'style.css',
    },
  ])(
    'preserves uncertainty with incomplete discovery in a $name',
    async ({ css, head, documents, incompleteKind, winnerUri }) => {
      const result = await rank(css, 'color', head, documents)

      expect(result.status).toBe('uncertain')
      expect(result.orderEstablished).toBe(false)
      expect(result.unresolvedInlineStyles).toEqual([])

      const candidate = result.leading

      if (candidate?.kind !== 'stylesheet') {
        throw new Error('Expected provisional stylesheet declaration')
      }

      expect(candidate.declaration.property).toBe('color')
      expect(candidate.declaration.value.trim()).toBe('blue')
      expect(candidate.declaration.location.uri).toBe(winnerUri)
      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])

      expect(candidate.occurrence.occurrence.analysis.result.status).toBe(
        incompleteKind === 'imported' ? 'complete' : 'partial',
      )

      expect(result.lowerPriority).toEqual([])
      expect(result.conditional).toEqual([])
      expect(result.uncertain).toEqual([])
      expect(result.unsupported).toEqual([])

      const contribution = evaluateDeclarationContribution(candidate.key, candidate.declaration, [
        result,
      ])

      expect(contribution.status).toBe('unresolved')
      expect(contribution.properties).toEqual([
        {
          property: 'color',
          status: 'unresolved',
          limitation: 'unresolved-ranking',
          rankings: [result],
        },
      ])
    },
  )

  it('does not establish an empty result when declaration discovery is incomplete', async () => {
    const result = await rank(unsupported)

    expect(result.status).toBe('uncertain')
    expect(result.orderEstablished).toBe(false)
    expect(result.leading).toBeUndefined()
    expect(result.lowerPriority).toEqual([])
    expect(result.conditional).toEqual([])
    expect(result.uncertain).toEqual([])
    expect(result.unsupported).toEqual([])
    expect(result.excluded).toEqual([])
  })

  it('establishes priority when stylesheet interpretation is complete', async () => {
    const result = await rank(supported)

    expect(result.status).toBe('established')
    expect(result.orderEstablished).toBe(true)
    expect(result.stylesheetOrder.status).toBe('complete')
    expect(result.stylesheetOrder.limitations).toEqual([])
    expect(result.orderLimitations).toEqual([])
    expect(Object.isFrozen(result.orderLimitations)).toBe(true)
    expect(result.leading?.declaration.value.trim()).toBe('blue')
  })
})

describe('Contextual winner classification', () => {
  it.each([
    {
      name: 'established priority',
      competitor: '',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'established',
      contribution: 'leading',
      orderEstablished: true,
    },
    {
      name: 'conditional competition',
      competitor: '#example:hover { color: red }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'conditional',
      contribution: 'unresolved',
      orderEstablished: true,
    },
    {
      name: 'incomplete stylesheet ordering',
      competitor: '',
      head: '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
      status: 'uncertain',
      contribution: 'unresolved',
      orderEstablished: false,
    },
    {
      name: 'unsupported competition',
      competitor: '@layer theme { .card { color: red !important } }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'unsupported',
      contribution: 'unresolved',
      orderEstablished: true,
    },
  ])(
    'distinguishes property contribution with $name',
    async ({ competitor, head, status, contribution, orderEstablished }) => {
      const ranking = await rank(`.card { color: blue } ${competitor}`, 'color', head)

      expect(ranking.status).toBe(status)
      expect(ranking.orderEstablished).toBe(orderEstablished)

      const candidate = ranking.leading

      if (candidate?.kind !== 'stylesheet') {
        throw new Error('Expected leading stylesheet declaration')
      }

      expect(candidate.declaration.property).toBe('color')
      expect(candidate.declaration.value.trim()).toBe('blue')
      expect(candidate.declaration.location.uri).toBe(root + 'style.css')
      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])

      const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [
        ranking,
      ])

      expect(result.declarationKey).toBe(candidate.key)
      expect(result.status).toBe(contribution)
      expect(result.properties).toEqual([
        {
          property: 'color',
          status: contribution,
          ...(contribution === 'unresolved' ? { limitation: 'unresolved-ranking' } : {}),
          rankings: [ranking],
        },
      ])
    },
  )

  it('does not establish a winner from excluded declarations', async () => {
    const ranking = await rank('.missing { color: blue }')

    expect(ranking.status).toBe('empty')
    expect(ranking.orderEstablished).toBe(true)
    expect(ranking.leading).toBeUndefined()
    expect(ranking.lowerPriority).toEqual([])
    expect(ranking.excluded).toHaveLength(1)

    const candidate = ranking.excluded[0]

    if (!candidate) {
      throw new Error('Expected excluded stylesheet declaration')
    }

    const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking])

    expect(result.status).toBe('excluded')
    expect(result.properties).toEqual([
      { property: 'color', status: 'excluded', rankings: [ranking] },
    ])

    const explanation = explainContextualContribution(candidate, result)

    if (!isContextualExplanationFamily(explanation, 'contribution')) {
      throw new Error('Expected contribution explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      '"color: blue" is excluded from the cascade ranking for all its affected properties.',
    )

    expect(explanation.reason).toEqual({
      family: 'contribution',
      code: 'excluded',
    })

    expectEducationalReferences(explanation, [])
    expect(explanation.parameters).toMatchObject({
      coverageComplete: true,
      properties: [{ property: 'color', status: 'excluded' }],
    })
    expect(explanation.evidence).toHaveLength(2)
    expect(explanation.evidence[1]).toEqual({
      kind: 'property-ranking',
      ranking,
    })
  })
})

describe('Contextual winner classification with complete property coverage', () => {
  const properties = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left']

  it.each([
    {
      name: 'conditional competition',
      competitor: '#example:hover { margin: 10px }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'conditional',
      contribution: 'unresolved',
    },
    {
      name: 'incomplete stylesheet ordering',
      competitor: '',
      head: '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
      status: 'uncertain',
      contribution: 'unresolved',
    },
    {
      name: 'unsupported competition',
      competitor: '@layer theme { .card { margin: 10px !important } }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'unsupported',
      contribution: 'unresolved',
    },
  ])(
    'distinguishes declaration-wide contribution with $name',
    async ({ competitor, head, status, contribution }) => {
      const css = `.card { margin: 20px } ${competitor}`
      const rankings = await Promise.all(properties.map((property) => rank(css, property, head)))

      const candidate = rankings[0]?.leading

      if (candidate?.kind !== 'stylesheet') {
        throw new Error('Expected leading shorthand declaration')
      }

      expect(candidate.declaration.property).toBe('margin')
      expect(candidate.declaration.value.trim()).toBe('20px')
      expect(candidate.declaration.location.uri).toBe(root + 'style.css')

      for (const ranking of rankings) {
        expect(ranking.status).toBe(status)
        expect(ranking.leading?.key).toBe(candidate.key)
        expect(ranking.leading?.propertyRelationship).toBe('shorthand')
      }

      const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, rankings)

      expect(result.declarationKey).toBe(candidate.key)
      expect(result.status).toBe(contribution)
      expect(result.properties).toHaveLength(properties.length)
      expect(result.properties).toEqual(
        expect.arrayContaining(
          properties.map((property) => ({
            property,
            status: contribution,
            ...(contribution === 'unresolved' ? { limitation: 'unresolved-ranking' } : {}),
            rankings: rankings.filter((ranking) => ranking.property === property),
          })),
        ),
      )
    },
  )
})

describe('Contextual override classification', () => {
  const properties = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left']

  it.each([
    {
      name: 'conditional competition',
      competitor: '#example:hover { margin: 30px; }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'conditional',
      contribution: 'unresolved',
      orderEstablished: true,
    },
    {
      name: 'incomplete stylesheet ordering',
      competitor: '',
      head: '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
      status: 'uncertain',
      contribution: 'unresolved',
      orderEstablished: false,
    },
    {
      name: 'unsupported competition',
      competitor: '@layer theme { .card { margin: 30px; } }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'unsupported',
      contribution: 'unresolved',
      orderEstablished: true,
    },
  ])(
    'distinguishes declaration-wide override with $name',
    async ({ competitor, head, status, contribution, orderEstablished }) => {
      const css = `.card { margin: 20px; } #example { margin: 10px; } ${competitor}`
      const rankings = await Promise.all(properties.map((property) => rank(css, property, head)))

      const candidate = rankings[0]?.lowerPriority[0]?.candidate

      if (candidate?.kind !== 'stylesheet') {
        throw new Error('Expected lower-priority stylesheet declaration')
      }

      expect(candidate.declaration.property).toBe('margin')
      expect(candidate.declaration.value.trim()).toBe('20px')
      expect(candidate.declaration.location.uri).toBe(root + 'style.css')
      expect(candidate.selector.text).toBe('.card')
      expect(candidate.selector.specificity).toEqual([0, 1, 0])

      for (const ranking of rankings) {
        expect(ranking.status).toBe(status)
        expect(ranking.orderEstablished).toBe(orderEstablished)
        expect(ranking.leading?.declaration.value.trim()).toBe('10px')
        expect(ranking.lowerPriority).toHaveLength(1)
        expect(ranking.lowerPriority[0]?.candidate.key).toBe(candidate.key)
        expect(ranking.lowerPriority[0]?.candidate.propertyRelationship).toBe('shorthand')
        expect(ranking.lowerPriority[0]?.reason).toBe('specificity')
      }

      const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, rankings)

      expect(result.declarationKey).toBe(candidate.key)
      expect(result.status).toBe(contribution)
      expect(result.properties).toHaveLength(properties.length)
      expect(result.properties).toEqual(
        expect.arrayContaining(
          properties.map((property) => ({
            property,
            status: contribution,
            ...(contribution === 'unresolved' ? { limitation: 'unresolved-ranking' } : {}),
            rankings: rankings.filter((ranking) => ranking.property === property),
          })),
        ),
      )
    },
  )
})

describe('Contextual selector alternative contribution', () => {
  const properties = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left']

  it.each([
    {
      name: 'matching and excluded alternatives',
      selectors: '.card, .missing',
      competitor: '',
      categories: ['leading', 'excluded'],
      outcomes: ['match', 'no-match'],
      status: 'established',
      contribution: 'leading',
    },
    {
      name: 'matching and conditional alternatives',
      selectors: '.card, #example:hover',
      competitor: '',
      categories: ['leading', 'conditional'],
      outcomes: ['match', 'conditional'],
      status: 'established',
      contribution: 'leading',
    },
    {
      name: 'lower priority and stronger conditional alternatives',
      selectors: '.card, #example:hover',
      competitor: '#example { margin: 10px; }',
      categories: ['lowerPriority', 'conditional'],
      outcomes: ['match', 'conditional'],
      status: 'conditional',
      contribution: 'unresolved',
    },
    {
      name: 'lower priority and weaker conditional alternatives',
      selectors: '.card, #example:hover',
      competitor: '#example { margin: 10px !important; }',
      categories: ['lowerPriority', 'conditional'],
      outcomes: ['match', 'conditional'],
      status: 'established',
      contribution: 'overridden',
    },
    {
      name: 'lower priority and excluded alternatives',
      selectors: '.card, .missing',
      competitor: '#example { margin: 10px; }',
      categories: ['lowerPriority', 'excluded'],
      outcomes: ['match', 'no-match'],
      status: 'established',
      contribution: 'overridden',
    },
    {
      name: 'excluded and conditional alternatives',
      selectors: '.missing, #example:hover',
      competitor: '',
      categories: ['conditional', 'excluded'],
      outcomes: ['no-match', 'conditional'],
      status: 'conditional',
      contribution: 'unresolved',
    },
  ])(
    'preserves consistent contribution for $name',
    async ({ selectors, competitor, categories, outcomes, status, contribution }) => {
      const css = `${selectors} { margin: 20px; } ${competitor}`
      const rankings = await Promise.all(properties.map((property) => rank(css, property)))

      let declarationKey: string | undefined
      let declaration: Parameters<typeof evaluateDeclarationContribution>[1] | undefined

      for (const ranking of rankings) {
        expect(ranking.status).toBe(status)
        expect(ranking.orderEstablished).toBe(true)
        expect(ranking.uncertain).toEqual([])
        expect(ranking.unsupported).toEqual([])
        expect(ranking.unresolvedInlineStyles).toEqual([])

        const groups = [
          { name: 'leading', candidates: ranking.leading ? [ranking.leading] : [] },
          {
            name: 'lowerPriority',
            candidates: ranking.lowerPriority.map(({ candidate }) => candidate),
          },
          { name: 'conditional', candidates: ranking.conditional },
          { name: 'excluded', candidates: ranking.excluded },
        ]

        const evidence = groups.flatMap(({ name, candidates }) =>
          candidates
            .filter((candidate) => candidate.declaration.value.trim() === '20px')
            .map((candidate) => ({ name, candidate })),
        )

        expect(evidence.map(({ name }) => name)).toEqual(categories)

        for (const { candidate } of evidence) {
          if (candidate.kind !== 'stylesheet') {
            throw new Error('Expected stylesheet selector alternative')
          }

          declarationKey ??= candidate.key
          declaration ??= candidate.declaration

          expect(candidate.key).toBe(declarationKey)
          expect(candidate.declaration).toEqual(declaration)
          expect(candidate.declaration.property).toBe('margin')
          expect(candidate.declaration.location.uri).toBe(root + 'style.css')
          expect(candidate.propertyRelationship).toBe('shorthand')
          expect(candidate.selectorApplicability.map(({ outcome }) => outcome)).toEqual(outcomes)
        }
      }

      if (declarationKey === undefined || declaration === undefined) {
        throw new Error('Expected shared declaration evidence')
      }

      const result = evaluateDeclarationContribution(declarationKey, declaration, rankings)

      expect(result.declarationKey).toBe(declarationKey)
      expect(result.status).toBe(contribution)
      expect(result.properties).toHaveLength(properties.length)
      expect(result.properties).toEqual(
        expect.arrayContaining(
          properties.map((property) => ({
            property,
            status: contribution,
            ...(contribution === 'unresolved' ? { limitation: 'unresolved-ranking' } : {}),
            rankings: rankings.filter((ranking) => ranking.property === property),
          })),
        ),
      )
    },
  )
})

describe('Explanation-ready contextual priority evidence', () => {
  it.each([
    {
      name: 'importance',
      css: '.card { color: blue !important; } #example { color: red; }',
      inlineStyle: undefined,
      reason: 'importance',
      leadingKind: 'stylesheet',
      leadingImportant: true,
      overriddenImportant: false,
      leadingSpecificity: [0, 1, 0],
      overriddenSpecificity: [1, 0, 0],
    },
    {
      name: 'inline precedence',
      css: '#example { color: red; }',
      inlineStyle: 'color: blue',
      reason: 'inline-precedence',
      leadingKind: 'inline',
      leadingImportant: false,
      overriddenImportant: false,
      leadingSpecificity: undefined,
      overriddenSpecificity: [1, 0, 0],
    },
    {
      name: 'specificity',
      css: '#example { color: blue; } .card { color: red; }',
      inlineStyle: undefined,
      reason: 'specificity',
      leadingKind: 'stylesheet',
      leadingImportant: false,
      overriddenImportant: false,
      leadingSpecificity: [1, 0, 0],
      overriddenSpecificity: [0, 1, 0],
    },
    {
      name: 'source order',
      css: '.card { color: red; } .card { color: blue; }',
      inlineStyle: undefined,
      reason: 'source-order',
      leadingKind: 'stylesheet',
      leadingImportant: false,
      overriddenImportant: false,
      leadingSpecificity: [0, 1, 0],
      overriddenSpecificity: [0, 1, 0],
    },
  ])(
    'preserves decisive evidence for $name',
    async ({
      css,
      inlineStyle,
      reason,
      leadingKind,
      leadingImportant,
      overriddenImportant,
      leadingSpecificity,
      overriddenSpecificity,
    }) => {
      const ranking = await rank(css, 'color', undefined, [], inlineStyle)

      expect(ranking.property).toBe('color')
      expect(ranking.contextKey).not.toBe('')
      expect(ranking.targetKey).not.toBe('')
      expect(ranking.status).toBe('established')
      expect(ranking.orderEstablished).toBe(true)
      expect(ranking.unresolvedInlineStyles).toEqual([])
      expect(ranking.conditional).toEqual([])
      expect(ranking.uncertain).toEqual([])
      expect(ranking.unsupported).toEqual([])
      expect(ranking.excluded).toEqual([])
      expect(ranking.lowerPriority).toHaveLength(1)

      const leading = ranking.leading
      const lower = ranking.lowerPriority[0]

      if (!leading || lower?.candidate.kind !== 'stylesheet') {
        throw new Error('Expected established priority comparison evidence')
      }

      const overridden = lower.candidate

      expect(lower.reason).toBe(reason)
      expect(leading.kind).toBe(leadingKind)
      expect(leading.key).not.toBe(overridden.key)
      expect(leading.sourceKey).not.toBe(overridden.sourceKey)
      expect(leading.declaration.value.trim()).toBe('blue')
      expect(overridden.declaration.value.trim()).toBe('red')
      expect(leading.declaration.important).toBe(leadingImportant)
      expect(overridden.declaration.important).toBe(overriddenImportant)
      expect(leading.propertyRelationship).toBe('direct')
      expect(overridden.propertyRelationship).toBe('direct')
      expect(leading.declaration.location.uri).toBe(
        root + (leading.kind === 'inline' ? 'index.html' : 'style.css'),
      )
      expect(overridden.declaration.location.uri).toBe(root + 'style.css')
      expect(overridden.selector.specificity).toEqual(overriddenSpecificity)
      expect(overridden.applicability.outcome).toBe('match')

      if (leading.kind === 'stylesheet') {
        expect(leading.selector.specificity).toEqual(leadingSpecificity)
        expect(leading.applicability.outcome).toBe('match')

        if (reason === 'source-order') {
          expect(leading.occurrence.key).toBe(overridden.occurrence.key)
          expect(leading.ruleIndex).toBeGreaterThan(overridden.ruleIndex)
        }
      }

      expect(
        evaluateDeclarationContribution(leading.key, leading.declaration, [ranking]).status,
      ).toBe('leading')
      expect(
        evaluateDeclarationContribution(overridden.key, overridden.declaration, [ranking]).status,
      ).toBe('overridden')
    },
  )
})

describe('Provisional contextual priority explanation evidence', () => {
  it.each([
    {
      name: 'conditional competition',
      competitor: '#example:hover { color: green; }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'conditional',
      orderEstablished: true,
      conditionalCount: 1,
      unsupportedCount: 0,
    },
    {
      name: 'incomplete stylesheet ordering',
      competitor: '',
      head: '<link rel="stylesheet" href="./style.css"><link rel="stylesheet" href="./missing.css">',
      status: 'uncertain',
      orderEstablished: false,
      conditionalCount: 0,
      unsupportedCount: 0,
    },
    {
      name: 'unsupported cascade layer',
      competitor: '@layer theme { .card { color: green; } }',
      head: '<link rel="stylesheet" href="./style.css">',
      status: 'unsupported',
      orderEstablished: true,
      conditionalCount: 0,
      unsupportedCount: 1,
    },
  ])(
    'preserves provisional comparison evidence for $name',
    async ({ competitor, head, status, orderEstablished, conditionalCount, unsupportedCount }) => {
      const ranking = await rank(
        `.card { color: red; } #example { color: blue; } ${competitor}`,
        'color',
        head,
      )

      expect(ranking.property).toBe('color')
      expect(ranking.contextKey).not.toBe('')
      expect(ranking.targetKey).not.toBe('')
      expect(ranking.status).toBe(status)
      expect(ranking.orderEstablished).toBe(orderEstablished)
      expect(ranking.unresolvedInlineStyles).toEqual([])
      expect(ranking.lowerPriority).toHaveLength(1)
      expect(ranking.conditional).toHaveLength(conditionalCount)
      expect(ranking.unsupported).toHaveLength(unsupportedCount)
      expect(ranking.uncertain).toEqual([])
      expect(ranking.excluded).toEqual([])

      const leading = ranking.leading
      const lower = ranking.lowerPriority[0]

      if (leading?.kind !== 'stylesheet' || lower?.candidate.kind !== 'stylesheet') {
        throw new Error('Expected provisional stylesheet comparison evidence')
      }

      const candidate = lower.candidate

      expect(lower.reason).toBe('specificity')
      expect(leading.key).not.toBe(candidate.key)
      expect(leading.sourceKey).not.toBe(candidate.sourceKey)
      expect(leading.declaration.value.trim()).toBe('blue')
      expect(candidate.declaration.value.trim()).toBe('red')
      expect(leading.selector.specificity).toEqual([1, 0, 0])
      expect(candidate.selector.specificity).toEqual([0, 1, 0])
      expect(leading.applicability.outcome).toBe('match')
      expect(candidate.applicability.outcome).toBe('match')

      for (const declaration of [leading, candidate]) {
        expect(declaration.propertyRelationship).toBe('direct')
        expect(declaration.declaration.location.uri).toBe(root + 'style.css')

        expect(
          evaluateDeclarationContribution(declaration.key, declaration.declaration, [ranking]),
        ).toEqual({
          declarationKey: declaration.key,
          status: 'unresolved',
          coverageComplete: true,
          rankings: [ranking],
          properties: [
            {
              property: 'color',
              status: 'unresolved',
              limitation: 'unresolved-ranking',
              rankings: [ranking],
            },
          ],
        })
      }

      for (const declaration of [...ranking.conditional, ...ranking.unsupported]) {
        expect(declaration.key).not.toBe(leading.key)
        expect(declaration.key).not.toBe(candidate.key)
        expect(declaration.declaration.value.trim()).toBe('green')
        expect(declaration.declaration.location.uri).toBe(root + 'style.css')
        expect(declaration.propertyRelationship).toBe('direct')
      }
    },
  )
})

describe('Contextual priority limitation evidence', () => {
  it.each([
    {
      name: 'cascade layers',
      css: '@layer theme { .card { color: red; } }',
      property: 'color',
      limitations: ['cascade-layer'],
    },
    {
      name: 'cascade rollback',
      css: '.card { color: revert; }',
      property: 'color',
      limitations: ['cascade-rollback'],
    },
    {
      name: 'cascade layer rollback',
      css: '.card { color: revert-layer; }',
      property: 'color',
      limitations: ['cascade-rollback'],
    },
    {
      name: 'unresolved shorthand values',
      css: '.card { margin: var(--spacing); }',
      property: 'margin-left',
      limitations: ['shorthand-value'],
    },
    {
      name: 'directional property overlap',
      css: '.card { margin-inline-start: 10px; }',
      property: 'margin-left',
      limitations: ['property-overlap'],
    },
    {
      name: 'universal property overlap',
      css: '.card { all: initial; }',
      property: 'color',
      limitations: ['property-overlap'],
    },
    {
      name: 'multiple priority limitations',
      css: '@layer theme { .card { color: revert-layer; } }',
      property: 'color',
      limitations: ['cascade-layer', 'cascade-rollback'],
    },
  ])('retains limitations for $name', async ({ css, property, limitations }) => {
    const ranking = await rank(css, property)

    expect(ranking.status).toBe('unsupported')
    expect(ranking.orderEstablished).toBe(true)
    expect(ranking.leading).toBeUndefined()
    expect(ranking.lowerPriority).toEqual([])
    expect(ranking.conditional).toEqual([])
    expect(ranking.uncertain).toEqual([])
    expect(ranking.excluded).toEqual([])
    expect(ranking.unsupported).toHaveLength(1)

    const candidate = ranking.unsupported[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected unsupported stylesheet declaration evidence')
    }

    expect(candidate.priorityLimitations).toEqual(limitations)
    expect(Object.isFrozen(candidate.priorityLimitations)).toBe(true)
    expect(candidate.applicability.outcome).toBe('match')
    expect(candidate.declaration.location.uri).toBe(root + 'style.css')

    expect(
      evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking]).status,
    ).toBe('unresolved')
  })

  it('retains empty limitations for supported declarations', async () => {
    const ranking = await rank('.card { color: red; } #example { color: blue; }')

    expect(ranking.status).toBe('established')
    expect(ranking.leading?.priorityLimitations).toEqual([])
    expect(ranking.lowerPriority).toHaveLength(1)
    expect(ranking.lowerPriority[0]?.candidate.priorityLimitations).toEqual([])
    expect(ranking.unsupported).toEqual([])
  })

  it('preserves exclusion independently of priority limitations', async () => {
    const ranking = await rank(
      '@layer theme { .missing { color: revert-layer; } } .card { color: blue; }',
    )

    expect(ranking.status).toBe('established')
    expect(ranking.leading?.declaration.value.trim()).toBe('blue')
    expect(ranking.leading?.priorityLimitations).toEqual([])
    expect(ranking.unsupported).toEqual([])
    expect(ranking.excluded).toHaveLength(1)

    const candidate = ranking.excluded[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected excluded stylesheet declaration evidence')
    }

    expect(candidate.applicability.outcome).toBe('no-match')
    expect(candidate.priorityLimitations).toEqual(['cascade-layer', 'cascade-rollback'])

    expect(
      evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking]),
    ).toEqual({
      declarationKey: candidate.key,
      status: 'excluded',
      coverageComplete: true,
      rankings: [ranking],
      properties: [{ property: 'color', status: 'excluded', rankings: [ranking] }],
    })
  })

  it('retains priority limitations for inline declarations', async () => {
    const ranking = await rank(
      '.card { color: blue; }',
      'color',
      undefined,
      [],
      'color: revert-layer',
    )

    expect(ranking.status).toBe('unsupported')
    expect(ranking.leading?.priorityLimitations).toEqual([])
    expect(ranking.unresolvedInlineStyles).toEqual([])
    expect(ranking.unsupported).toHaveLength(1)

    const candidate = ranking.unsupported[0]

    if (candidate?.kind !== 'inline') {
      throw new Error('Expected unsupported inline declaration evidence')
    }

    expect(candidate.priorityLimitations).toEqual(['cascade-rollback'])
    expect(candidate.declaration.cssWideKeyword).toBe('revert-layer')
    expect(candidate.declaration.location.uri).toBe(root + 'index.html')

    expect(
      evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking]).status,
    ).toBe('unresolved')
  })
})

describe('Contextual priority limitations for incomplete normalized evidence', () => {
  const cases: readonly {
    limitation: string
    transform: (rule: StyleRule) => StyleRule
  }[] = [
    {
      limitation: 'missing-specificity',
      transform: (rule) => ({
        ...rule,
        selectors: rule.selectors.map((selector) => {
          const copy = { ...selector }
          delete copy.specificity
          return copy
        }),
      }),
    },
    {
      limitation: 'selector-provenance',
      transform: (rule) => ({
        ...rule,
        selectors: rule.selectors.map((selector) => ({
          ...selector,
          provenance: { kind: 'unknown' },
        })),
      }),
    },
    {
      limitation: 'rule-provenance',
      transform: (rule) => ({
        ...rule,
        provenance: { kind: 'unknown' },
      }),
    },
    {
      limitation: 'selector-origin',
      transform: (rule) => {
        const copy = { ...rule }
        delete copy.selectorOrigin
        return copy
      },
    },
    {
      limitation: 'unknown-nesting',
      transform: (rule) => {
        const copy = { ...rule }
        delete copy.nesting
        return copy
      },
    },
    {
      limitation: 'unknown-layers',
      transform: (rule) => {
        const copy = { ...rule }
        delete copy.layers
        return copy
      },
    },
    {
      limitation: 'declaration-provenance',
      transform: (rule) => ({
        ...rule,
        declarations: rule.declarations.map((declaration) => ({
          ...declaration,
          provenance: { kind: 'unknown' },
        })),
      }),
    },
  ]

  it.each(cases)('retains $limitation', async ({ limitation, transform }) => {
    const ranking = await rank(
      '.card { color: red; }',
      'color',
      undefined,
      [],
      undefined,
      false,
      transform,
    )

    expect(['uncertain', 'unsupported']).toContain(ranking.status)
    expect(ranking.orderEstablished).toBe(true)
    expect(ranking.leading).toBeUndefined()
    expect(ranking.lowerPriority).toEqual([])
    expect(ranking.conditional).toEqual([])
    expect(ranking.excluded).toEqual([])

    const candidates = [...ranking.uncertain, ...ranking.unsupported]

    expect(candidates).toHaveLength(1)

    const candidate = candidates[0]

    if (candidate?.kind !== 'stylesheet') {
      throw new Error('Expected incomplete stylesheet declaration evidence')
    }

    expect(candidate.priorityLimitations).toEqual([limitation])
    expect(candidate.declaration.value.trim()).toBe('red')
    expect(candidate.declaration.location.uri).toBe(root + 'style.css')

    expect(
      evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking]),
    ).toEqual({
      declarationKey: candidate.key,
      status: 'unresolved',
      coverageComplete: true,
      rankings: [ranking],
      properties: [
        {
          property: 'color',
          status: 'unresolved',
          limitation: 'unresolved-ranking',
          rankings: [ranking],
        },
      ],
    })
  })
})

describe('Complete longhand declaration contribution', () => {
  it.each([
    ['color', 'red', 'blue'],
    ['margin-left', '20px', '10px'],
    ['padding-top', '20px', '10px'],
    ['flex-grow', '1', '2'],
  ])('establishes complete contribution for %s', async (property, first, second) => {
    const ranking = await rank(
      `.card { ${property}: ${first}; } #example { ${property}: ${second}; }`,
      property,
    )

    expect(ranking.status).toBe('established')
    expect(ranking.orderEstablished).toBe(true)
    expect(ranking.lowerPriority).toHaveLength(1)
    expect(ranking.conditional).toEqual([])
    expect(ranking.uncertain).toEqual([])
    expect(ranking.unsupported).toEqual([])
    expect(ranking.excluded).toEqual([])

    const leading = ranking.leading
    const overridden = ranking.lowerPriority[0]?.candidate

    if (leading?.kind !== 'stylesheet' || overridden?.kind !== 'stylesheet') {
      throw new Error('Expected competing stylesheet declarations')
    }

    expect(leading.key).not.toBe(overridden.key)
    expect(leading.declaration.property).toBe(property)
    expect(overridden.declaration.property).toBe(property)
    expect(leading.declaration.value.trim()).toBe(second)
    expect(overridden.declaration.value.trim()).toBe(first)
    expect(leading.propertyRelationship).toBe('direct')
    expect(overridden.propertyRelationship).toBe('direct')
    expect(leading.selector.text).toBe('#example')
    expect(overridden.selector.text).toBe('.card')
    expect(leading.declaration.location.uri).toBe(root + 'style.css')
    expect(overridden.declaration.location.uri).toBe(root + 'style.css')
    expect(ranking.lowerPriority[0]?.reason).toBe('specificity')

    expect(evaluateDeclarationContribution(leading.key, leading.declaration, [ranking])).toEqual({
      declarationKey: leading.key,
      status: 'leading',
      coverageComplete: true,
      rankings: [ranking],
      properties: [{ property, status: 'leading', rankings: [ranking] }],
    })

    expect(
      evaluateDeclarationContribution(overridden.key, overridden.declaration, [ranking]),
    ).toEqual({
      declarationKey: overridden.key,
      status: 'overridden',
      coverageComplete: true,
      rankings: [ranking],
      properties: [{ property, status: 'overridden', rankings: [ranking] }],
    })
  })
})

describe('Property-specific declaration contribution', () => {
  const marginProperties = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left']

  it.each([
    [
      '.card { margin: 20px; }',
      'leading',
      '"margin: 20px" is the leading declaration for all its affected properties.',
    ],
    [
      '.card { margin: 20px; margin-left: 10px; }',
      'partially-overridden',
      '"margin: 20px" remains leading for "margin-top", "margin-right", "margin-bottom" but is overridden for "margin-left".',
    ],
    [
      '.card { margin: 20px; } #example { margin: 10px; }',
      'overridden',
      '"margin: 20px" is overridden for all its affected properties.',
    ],
    [
      '.card { margin: 20px; margin-left: var(--spacing); }',
      'partially-overridden',
      '"margin: 20px" remains leading for "margin-top", "margin-right", "margin-bottom" but is overridden for "margin-left".',
    ],
    [
      '.card { margin: 20px; margin-inline-start: 10px; }',
      'unresolved',
      'The complete contribution of "margin: 20px" cannot be established because a property ranking remains unresolved.',
    ],
    [
      '.card { margin: 20px; margin-left: revert-layer; }',
      'unresolved',
      'The complete contribution of "margin: 20px" cannot be established because a property ranking remains unresolved.',
    ],
  ])('summarizes declaration contribution in %s', async (css, expected, message) => {
    const rankings = await Promise.all(marginProperties.map((property) => rank(css, property)))

    const first = rankings[0]
    const candidate = [
      first?.leading,
      ...(first?.lowerPriority.map(({ candidate }) => candidate) ?? []),
      ...(first?.unsupported ?? []),
    ].find(
      (candidate) =>
        candidate?.declaration.property === 'margin' &&
        candidate.declaration.value.trim() === '20px',
    )

    if (!candidate) {
      throw new Error('Expected the original shorthand declaration')
    }

    if (expected === 'leading' || expected === 'overridden') {
      expect(candidate.kind).toBe('stylesheet')
      expect(candidate.declaration.location.uri).toBe(root + 'style.css')

      for (const ranking of rankings) {
        expect(ranking.status).toBe('established')
        expect(ranking.orderEstablished).toBe(true)
        expect(ranking.leading?.propertyRelationship).toBe('shorthand')

        if (expected === 'leading') {
          expect(ranking.leading?.key).toBe(candidate.key)
          expect(ranking.lowerPriority).toEqual([])
        } else {
          expect(ranking.leading?.declaration.value.trim()).toBe('10px')
          expect(ranking.lowerPriority).toHaveLength(1)
          expect(ranking.lowerPriority[0]?.candidate.key).toBe(candidate.key)
          expect(ranking.lowerPriority[0]?.candidate.propertyRelationship).toBe('shorthand')
          expect(ranking.lowerPriority[0]?.reason).toBe('specificity')
        }
      }
    }

    const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, rankings)

    expect(result.declarationKey).toBe(candidate.key)
    expect(result.status).toBe(expected)
    expect(result.properties).toHaveLength(4)
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.properties)).toBe(true)
    expect(Object.isFrozen(result.rankings)).toBe(true)
    expect(result.rankings).not.toBe(rankings)
    expect(result.rankings).toHaveLength(rankings.length)

    for (const [index, ranking] of rankings.entries()) {
      expect(result.rankings[index]).toBe(ranking)
    }

    expect(result.coverageComplete).toBe(true)

    const explanation = explainContextualContribution(candidate, result)

    if (!isContextualExplanationFamily(explanation, 'contribution')) {
      throw new Error('Expected contribution explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(message)

    expect(explanation.reason).toEqual({
      family: 'contribution',
      code: expected,
    })

    expectEducationalReferences(
      explanation,
      ['leading', 'overridden', 'partially-overridden'].includes(expected)
        ? ['css.cascade', 'css.shorthand']
        : ['css.shorthand'],
    )
    expect(explanation.parameters).toEqual({
      declaration: {
        property: 'margin',
        value: candidate.declaration.value,
        important: candidate.declaration.important,
        ...(candidate.declaration.cssWideKeyword === undefined
          ? {}
          : { cssWideKeyword: candidate.declaration.cssWideKeyword }),
        ...(candidate.declaration.valueEvidence === undefined
          ? {}
          : { valueEvidence: candidate.declaration.valueEvidence }),
      },
      coverageComplete: true,
      properties: result.properties.map(({ property, status, limitation }) => ({
        property,
        status,
        ...(limitation === undefined ? {} : { limitation }),
      })),
    })

    expect(explanation.evidence).toHaveLength(5)
    expect(explanation.evidence[0]).toMatchObject({
      kind: 'declaration',
      declarationKey: candidate.key,
      sourceKey: candidate.sourceKey,
      location: candidate.declaration.location,
    })

    const rankingEvidence = explanation.evidence.filter(
      (evidence) => evidence.kind === 'property-ranking',
    )

    expect(rankingEvidence).toHaveLength(4)

    for (const ranking of rankings) {
      expect(rankingEvidence.some((evidence) => evidence.ranking === ranking)).toBe(true)
    }

    expect(Object.isFrozen(explanation)).toBe(true)
    expect(Object.isFrozen(explanation.reason)).toBe(true)
    expect(Object.isFrozen(explanation.parameters)).toBe(true)
    expect(Object.isFrozen(explanation.evidence)).toBe(true)

    for (const evidence of explanation.evidence) {
      expect(Object.isFrozen(evidence)).toBe(true)
    }

    for (const property of result.properties) {
      if (expected === 'leading' || expected === 'overridden') {
        expect(property.status).toBe(expected)
        expect(property.limitation).toBeUndefined()
      }

      expect(Object.isFrozen(property)).toBe(true)
      expect(Object.isFrozen(property.rankings)).toBe(true)
      expect(property.rankings).toHaveLength(1)
      expect(property.rankings[0]).toBe(
        rankings.find((ranking) => ranking.property === property.property),
      )
    }
  })

  it('does not confirm a declaration-wide override with missing property rankings', async () => {
    const ranking = await rank('.card { margin: 20px; margin-left: 10px; }', 'margin-left')
    const candidate = ranking.lowerPriority[0]?.candidate

    if (!candidate) {
      throw new Error('Expected an overridden shorthand declaration')
    }

    const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking])

    expect(result.status).toBe('unresolved')
    expect(result.coverageComplete).toBe(true)
    expect(result.properties.find(({ property }) => property === 'margin-left')).toEqual({
      property: 'margin-left',
      status: 'overridden',
      rankings: [ranking],
    })

    const missing = result.properties.filter(({ property }) => property !== 'margin-left')

    expect(missing).toHaveLength(3)

    for (const property of missing) {
      expect(property.status).toBe('unresolved')
      expect(property.limitation).toBe('missing-ranking')
      expect(property.rankings).toEqual([])
    }

    const explanation = explainContextualContribution(candidate, result)

    if (!isContextualExplanationFamily(explanation, 'contribution')) {
      throw new Error('Expected contribution explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      'The complete contribution of "margin: 20px" cannot be established because a property ranking is unavailable.',
    )

    expectEducationalReferences(explanation, ['css.shorthand'])

    expect(explanation.reason).toEqual({
      family: 'contribution',
      code: 'unresolved',
    })
    expect(explanation.parameters).toMatchObject({
      coverageComplete: true,
      properties: expect.arrayContaining([
        { property: 'margin-left', status: 'overridden' },
        ...missing.map(({ property }) => ({
          property,
          status: 'unresolved',
          limitation: 'missing-ranking',
        })),
      ]),
    })
    expect(explanation.evidence).toHaveLength(2)
    expect(explanation.evidence[1]).toEqual({
      kind: 'property-ranking',
      ranking,
    })
  })

  it.each(['revert', 'revert-layer'])(
    'does not establish an ordinary winner for %s',
    async (value) => {
      const result = await rank(`.card { color: red; color: ${value}; }`)

      expect(result.status).toBe('unsupported')
      expect(result.unsupported).toHaveLength(1)
    },
  )
})

describe('Declaration contribution safeguards', () => {
  it('does not confirm complete override from incomplete property coverage', async () => {
    const ranking = await rank(
      '.card { background: red; background-color: blue; }',
      'background-color',
    )
    const candidate = ranking.lowerPriority[0]?.candidate

    if (!candidate) {
      throw new Error('Expected the background declaration')
    }

    const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [ranking])

    expect(result.status).toBe('unresolved')
    expect(result.coverageComplete).toBe(false)
    expect(result.properties.find(({ property }) => property === 'background-color')).toEqual({
      property: 'background-color',
      status: 'overridden',
      rankings: [ranking],
    })

    const explanation = explainContextualContribution(candidate, result)

    if (!isContextualExplanationFamily(explanation, 'contribution')) {
      throw new Error('Expected contribution explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      'The complete contribution of "background: red" cannot be established because its affected property coverage is incomplete and a property ranking is unavailable.',
    )

    expect(explanation.reason).toEqual({
      family: 'contribution',
      code: 'unresolved',
    })
    expect(explanation.parameters).toMatchObject({
      coverageComplete: false,
      properties: expect.arrayContaining([{ property: 'background-color', status: 'overridden' }]),
    })
  })

  it.each(['margin-top', 'color'])(
    'rejects property conclusions from mixed markup targets with a %s ranking',
    async (property) => {
      const css = '.card { margin: 20px; margin-left: 10px; }'
      const left = await rank(css, 'margin-left')
      const other = await rank(css, property)
      const candidate = left.lowerPriority[0]?.candidate

      if (!candidate) {
        throw new Error('Expected the margin declaration')
      }

      const differentTarget = Object.freeze({
        ...other,
        targetKey: 'different-markup-target',
      })

      const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [
        left,
        differentTarget,
      ])

      expect(result.rankings).toHaveLength(2)
      expect(result.rankings[0]).toBe(left)
      expect(result.rankings[1]).toBe(differentTarget)

      expect(result.properties.some(({ rankings }) => rankings.includes(differentTarget))).toBe(
        property === 'margin-top',
      )

      expect(result.status).toBe('unresolved')
      expect(result.properties.every(({ status }) => status === 'unresolved')).toBe(true)
      expect(result.properties.every(({ limitation }) => limitation === 'mixed-contexts')).toBe(
        true,
      )

      const explanation = explainContextualContribution(candidate, result)

      if (!isContextualExplanationFamily(explanation, 'contribution')) {
        throw new Error('Expected contribution explanation')
      }

      expect(formatContextualExplanationEnglish(explanation)).toBe(
        'The complete contribution of "margin: 20px" cannot be established because the supplied rankings belong to different element contexts.',
      )

      expect(explanation.reason).toEqual({
        family: 'contribution',
        code: 'unresolved',
      })
      expect(explanation.parameters).toMatchObject({
        properties: result.properties.map(({ property }) => ({
          property,
          status: 'unresolved',
          limitation: 'mixed-contexts',
        })),
      })

      const rankingEvidence = explanation.evidence.filter(
        (evidence) => evidence.kind === 'property-ranking',
      )

      expect(rankingEvidence).toHaveLength(2)
      expect(rankingEvidence.some((evidence) => evidence.ranking === left)).toBe(true)
      expect(rankingEvidence.some((evidence) => evidence.ranking === differentTarget)).toBe(true)
    },
  )

  it('does not resolve duplicate property rankings', async () => {
    const ranking = await rank('.card { margin: 20px; }', 'margin-top')
    const candidate = ranking.leading

    if (!candidate) {
      throw new Error('Expected the margin declaration')
    }

    const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [
      ranking,
      ranking,
    ])

    expect(result.status).toBe('unresolved')
    expect(result.properties.every(({ status }) => status === 'unresolved')).toBe(true)

    expect(result.rankings).toEqual([ranking, ranking])
    expect(result.rankings[0]).toBe(ranking)
    expect(result.rankings[1]).toBe(ranking)

    expect(result.properties.find(({ property }) => property === 'margin-top')).toEqual({
      property: 'margin-top',
      status: 'unresolved',
      limitation: 'duplicate-ranking',
      rankings: [ranking, ranking],
    })

    const explanation = explainContextualContribution(candidate, result)

    if (!isContextualExplanationFamily(explanation, 'contribution')) {
      throw new Error('Expected contribution explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      'The complete contribution of "margin: 20px" cannot be established because multiple rankings exist for the same property and a property ranking is unavailable.',
    )

    expect(explanation.reason).toEqual({
      family: 'contribution',
      code: 'unresolved',
    })
    expect(explanation.parameters).toMatchObject({
      properties: expect.arrayContaining([
        {
          property: 'margin-top',
          status: 'unresolved',
          limitation: 'duplicate-ranking',
        },
      ]),
    })

    const rankingEvidence = explanation.evidence.filter(
      (evidence) => evidence.kind === 'property-ranking',
    )

    expect(rankingEvidence).toHaveLength(1)
    expect(rankingEvidence[0]?.ranking).toBe(ranking)
  })

  it('preserves unresolved contribution when a declaration is absent from an established ranking', async () => {
    const ranking = await rank('.card { color: red; color: blue; }')
    const candidate = ranking.lowerPriority[0]?.candidate

    if (!candidate) {
      throw new Error('Expected the overridden declaration')
    }

    const incompleteRanking = Object.freeze({
      ...ranking,
      lowerPriority: Object.freeze([]),
    })

    const result = evaluateDeclarationContribution(candidate.key, candidate.declaration, [
      incompleteRanking,
    ])

    expect(result.status).toBe('unresolved')
    expect(result.properties).toEqual([
      {
        property: 'color',
        status: 'unresolved',
        limitation: 'unresolved-declaration',
        rankings: [incompleteRanking],
      },
    ])

    const explanation = explainContextualContribution(candidate, result)

    if (!isContextualExplanationFamily(explanation, 'contribution')) {
      throw new Error('Expected contribution explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      'The complete contribution of "color: red" cannot be established because the declaration has no established contribution in its property ranking.',
    )

    expectEducationalReferences(explanation, [])

    expect(explanation.reason).toEqual({
      family: 'contribution',
      code: 'unresolved',
    })
    expect(explanation.parameters).toMatchObject({
      coverageComplete: true,
      properties: [
        {
          property: 'color',
          status: 'unresolved',
          limitation: 'unresolved-declaration',
        },
      ],
    })
    expect(explanation.evidence[0]).toMatchObject({
      kind: 'declaration',
      declarationKey: candidate.key,
      location: candidate.declaration.location,
    })
  })

  it('rejects contribution explanations for a different declaration', async () => {
    const ranking = await rank('.card { color: red; color: blue; }')
    const leading = ranking.leading
    const overridden = ranking.lowerPriority[0]?.candidate

    if (!leading || !overridden) {
      throw new Error('Expected competing declarations')
    }

    const contribution = evaluateDeclarationContribution(leading.key, leading.declaration, [
      ranking,
    ])

    expect(() => explainContextualContribution(overridden, contribution)).toThrow(
      'Contribution does not belong to the supplied declaration',
    )
  })

  it.each([
    ['margin: 20px; margin-left: 10px', 'margin'],
    ['border: 1px solid red; border-color: blue', 'border'],
    ['grid-area: 1 / 2 / 3 / 4; grid-column: 2 / 5', 'grid-area'],
    ['margin: 20px; margin-inline-start: 10px', 'margin'],
    ['background: red; background-position: center', 'background'],
  ])('preserves partial competition when querying %s', async (css, property) => {
    const result = await rank(`.card { ${css}; }`, property)

    expect(result.status).toBe('unsupported')
    expect(
      result.unsupported.some((candidate) => candidate.propertyRelationship === 'overlapping'),
    ).toBe(true)
  })
})

describe('Contextual CSS-wide keyword priority', () => {
  it.each([
    'REVERT',
    'REVERT-LAYER',
    String.raw`r\65 vert`,
    String.raw`r\65 vert-layer`,
    '/* before */ revert /* after */',
  ])('preserves rollback uncertainty for %s', async (value) => {
    const result = await rank(`.card { color: red; color: ${value}; }`)

    expect(result.status).toBe('unsupported')
    expect(result.unsupported).toHaveLength(1)
    expect(result.unsupported[0]?.declaration.cssWideKeyword).toMatch(/^revert(?:-layer)?$/)
  })

  it.each(['revert', 'revert-layer', String.raw`r\65 vert-layer`])(
    'preserves shorthand rollback uncertainty for %s',
    async (value) => {
      const result = await rank(`.card { margin-left: 10px; margin: ${value}; }`, 'margin-left')

      expect(result.status).toBe('unsupported')
      expect(result.unsupported[0]?.propertyRelationship).toBe('shorthand')
    },
  )

  it.each(['initial', 'inherit', 'unset'])(
    'preserves ordinary authored priority for %s',
    async (value) => {
      const result = await rank(`.card { margin-left: 10px; margin: ${value}; }`, 'margin-left')

      expect(result.status).toBe('established')
      expect(result.leading?.declaration.cssWideKeyword).toBe(value)
      expect(result.leading?.propertyRelationship).toBe('shorthand')
    },
  )
})

describe('Contextual inline declaration priority', () => {
  it.each([
    ['#example { color: red }', 'color: blue', 'blue', 'inline-precedence'],
    ['#example { color: red !important }', 'color: blue', 'red', 'importance'],
    ['#example { color: red }', 'color: blue !important', 'blue', 'importance'],
    ['#example { color: red !important }', 'color: blue !important', 'blue', 'inline-precedence'],
  ])('compares stylesheet %s with inline %s', async (css, inlineStyle, value, reason) => {
    const result = await rank(css, 'color', undefined, [], inlineStyle)

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe(value)
    expect(result.lowerPriority).toHaveLength(1)
    expect(result.lowerPriority[0]?.reason).toBe(reason)
  })

  it('establishes an inline-only declaration', async () => {
    const result = await rank('', 'color', undefined, [], 'color: blue')

    expect(result.status).toBe('established')
    expect(result.leading?.kind).toBe('inline')
    expect(result.leading?.declaration.value.trim()).toBe('blue')
  })

  it('preserves authored inline declaration order', async () => {
    const result = await rank('', 'color', undefined, [], 'color: red; color: blue')

    expect(result.status).toBe('established')
    expect(result.orderEstablished).toBe(true)
    expect(result.orderLimitations).toEqual([])
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it('preserves ordering uncertainty for multiple authored inline styles', async () => {
    const { project, association, target } = await analyzeContextualPriority(
      '',
      'color',
      undefined,
      [],
      'color: red; color: blue',
    )

    const context = target.context
    const analysis = project.inlineStyles?.[0]
    const first = analysis?.declarations[0]
    const second = analysis?.declarations[1]

    if (context.kind !== 'document' || !analysis || !first || !second) {
      throw new Error('Expected authored inline declaration evidence')
    }

    // Model distinct normalized occurrences without assuming adapter-specific syntax.
    const firstFinding = {
      ...analysis.finding,
      location: first.location,
    }

    const secondFinding = {
      ...analysis.finding,
      location: second.location,
    }

    const firstAnalysis = {
      ...analysis,
      finding: firstFinding,
      declarations: [first],
    }

    const secondAnalysis = {
      ...analysis,
      finding: secondFinding,
      declarations: [second],
    }

    const updatedContext = {
      ...context,
      analysis: {
        ...context.analysis,
        result: {
          ...context.analysis.result,
          inlineStyles: [firstFinding, secondFinding],
        },
      },
    }

    const result = rankContextualPropertyDeclarations(
      { ...target, context: updatedContext },
      { ...association, context: updatedContext },
      'color',
      project.componentStyleBoundaries,
      { inlineStyles: [firstAnalysis, secondAnalysis] },
    )

    expect(result.status).toBe('uncertain')
    expect(result.orderEstablished).toBe(false)
    expect(result.stylesheetOrder).toBe(association.order)
    expect(result.stylesheetOrder.status).toBe('complete')
    expect(result.unresolvedInlineStyles).toEqual([])
    expect(result.orderLimitations).toHaveLength(1)

    const limitation = result.orderLimitations[0]

    if (limitation?.reason !== 'multiple-inline-styles') {
      throw new Error('Expected multiple inline style ordering limitation')
    }

    expect(limitation.inlineStyles).toHaveLength(2)
    expect(limitation.inlineStyles[0]?.analysis).toBe(firstAnalysis)
    expect(limitation.inlineStyles[1]?.analysis).toBe(secondAnalysis)
    expect(new Set(limitation.inlineStyles.map(({ key }) => key)).size).toBe(2)

    expect(Object.isFrozen(result.orderLimitations)).toBe(true)
    expect(Object.isFrozen(limitation)).toBe(true)
    expect(Object.isFrozen(limitation.inlineStyles)).toBe(true)

    const explanations = explainContextualPriority({ ...target, context: updatedContext }, result)

    const orderingExplanations = explanations.filter(
      ({ reason }) => reason.family === 'ordering-limitation',
    )

    expect(orderingExplanations).toHaveLength(1)

    const explanation = orderingExplanations[0]

    if (!explanation || !isContextualExplanationFamily(explanation, 'ordering-limitation')) {
      throw new Error('Expected ordering limitation explanation')
    }

    expect(formatContextualExplanationEnglish(explanation)).toBe(
      'Cascade ordering for "color" cannot be fully established because the ordering of multiple inline styles is unresolved.',
    )

    expect(orderingExplanations[0]).toMatchObject({
      reason: {
        family: 'ordering-limitation',
        code: 'multiple-inline-styles',
      },
      parameters: {
        property: 'color',
        status: 'uncertain',
        orderEstablished: false,
        stylesheetOrderStatus: 'complete',
      },
    })

    const evidence = orderingExplanations[0]?.evidence.find(
      (item) => item.kind === 'contextual-order',
    )

    expect(evidence).toBeDefined()
    expect(evidence?.limitation).toBe(limitation)
    expect(explanations[0]?.evidence.find((item) => item.kind === 'contextual-order')).toBe(
      evidence,
    )
    expect(Object.isFrozen(evidence)).toBe(true)
  })

  it('preserves importance before inline declaration order', async () => {
    const result = await rank('', 'color', undefined, [], 'color: red !important; color: blue')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.value.trim()).toBe('red')
    expect(result.lowerPriority[0]?.reason).toBe('importance')
  })

  it('preserves inline shorthand relationships', async () => {
    const result = await rank(
      '.card { margin-left: 1px }',
      'margin-left',
      undefined,
      [],
      'margin: 2px',
    )

    expect(result.status).toBe('established')
    expect(result.leading?.kind).toBe('inline')
    expect(result.leading?.propertyRelationship).toBe('shorthand')
    expect(result.leading?.declaration.property).toBe('margin')
    expect(result.lowerPriority[0]?.reason).toBe('inline-precedence')
  })

  it('preserves inline longhand ordering after a shorthand', async () => {
    const result = await rank('', 'margin-left', undefined, [], 'margin: 2px; margin-left: 3px')

    expect(result.status).toBe('established')
    expect(result.leading?.declaration.property).toBe('margin-left')
    expect(result.lowerPriority[0]?.reason).toBe('source-order')
  })

  it('does not confirm a stylesheet winner with incomplete inline evidence', async () => {
    const result = await rank('.card { color: red }', 'color', undefined, [], 'color: blue; broken')

    expect(result.status).toBe('uncertain')
    expect(result.unresolvedInlineStyles).toHaveLength(1)
    expect(result.uncertain).toHaveLength(1)
  })

  it('preserves incomplete inline evidence without relevant declarations', async () => {
    const result = await rank('.card { color: red }', 'color', undefined, [], 'margin: 2px; broken')

    expect(result.status).toBe('uncertain')
    expect(result.unresolvedInlineStyles).toHaveLength(1)
  })

  it('preserves an inline winner against a normal conditional stylesheet declaration', async () => {
    const result = await rank(
      '#example:hover { color: red }',
      'color',
      undefined,
      [],
      'color: blue',
    )

    expect(result.status).toBe('established')
    expect(result.leading?.kind).toBe('inline')
    expect(result.conditional).toHaveLength(1)
  })

  it('preserves an important conditional stylesheet competitor', async () => {
    const result = await rank(
      '#example:hover { color: red !important }',
      'color',
      undefined,
      [],
      'color: blue',
    )

    expect(result.status).toBe('conditional')
    expect(result.leading?.kind).toBe('inline')
    expect(result.conditional).toHaveLength(1)
  })

  it('does not invent competitors from empty inline styles', async () => {
    const result = await rank('.card { color: red }', 'color', undefined, [], '')

    expect(result.status).toBe('established')
    expect(result.leading?.kind).toBe('stylesheet')
    expect(result.lowerPriority).toEqual([])
    expect(result.unresolvedInlineStyles).toEqual([])
  })
})

describe('Unsupported contextual inline and stylesheet competition', () => {
  it.each([
    {
      css: '.card { color: blue; }',
      inlineStyle: 'color: revert-layer',
      leadingKind: 'stylesheet',
      unsupportedKind: 'inline',
      important: false,
    },
    {
      css: '.card { color: revert-layer; }',
      inlineStyle: 'color: blue',
      leadingKind: 'inline',
      unsupportedKind: 'stylesheet',
      important: false,
    },
    {
      css: '.card { color: revert-layer !important; }',
      inlineStyle: 'color: blue !important',
      leadingKind: 'inline',
      unsupportedKind: 'stylesheet',
      important: true,
    },
    {
      css: '.card { color: blue !important; }',
      inlineStyle: 'color: revert-layer !important',
      leadingKind: 'stylesheet',
      unsupportedKind: 'inline',
      important: true,
    },
  ])(
    'preserves unsupported $unsupportedKind competition with $inlineStyle',
    async ({ css, inlineStyle, leadingKind, unsupportedKind, important }) => {
      const result = await rank(css, 'color', undefined, [], inlineStyle)

      expect(result.status).toBe('unsupported')
      expect(result.orderEstablished).toBe(true)
      expect(result.unresolvedInlineStyles).toEqual([])
      expect(result.lowerPriority).toEqual([])
      expect(result.conditional).toEqual([])
      expect(result.uncertain).toEqual([])
      expect(result.excluded).toEqual([])
      expect(result.unsupported).toHaveLength(1)

      const leading = result.leading
      const unsupported = result.unsupported[0]

      if (!leading || !unsupported) {
        throw new Error('Expected provisional leading and unsupported declarations')
      }

      expect(leading.kind).toBe(leadingKind)
      expect(leading.declaration.value.trim()).toBe('blue')
      expect(leading.declaration.important).toBe(important)
      expect(leading.propertyRelationship).toBe('direct')

      expect(unsupported.kind).toBe(unsupportedKind)
      expect(unsupported.declaration.cssWideKeyword).toBe('revert-layer')
      expect(unsupported.declaration.important).toBe(important)
      expect(unsupported.propertyRelationship).toBe('direct')
      expect(unsupported.key).not.toBe(leading.key)

      for (const candidate of [leading, unsupported]) {
        expect(candidate.declaration.location.uri).toBe(
          root + (candidate.kind === 'inline' ? 'index.html' : 'style.css'),
        )

        const contribution = evaluateDeclarationContribution(candidate.key, candidate.declaration, [
          result,
        ])

        expect(contribution.status).toBe('unresolved')
        expect(contribution.properties).toEqual([
          {
            property: 'color',
            status: 'unresolved',
            limitation: 'unresolved-ranking',
            rankings: [result],
          },
        ])
      }
    },
  )
})

describe('Missing contextual inline interpretation evidence', () => {
  it('does not confirm a stylesheet winner when inline interpretation is missing', async () => {
    const result = await rank('.card { color: blue }', 'color', undefined, [], 'color: red', true)

    expect(result.status).toBe('uncertain')
    expect(result.unresolvedInlineStyles).toHaveLength(1)
    expect(result.leading?.declaration.value.trim()).toBe('blue')
    expect(result.unresolvedInlineStyles[0]?.analysis.status).toBe('unsupported')
  })

  it('distinguishes ambiguous inline interpretation from multiple authored occurrences', async () => {
    const { project, association, target } = await analyzeContextualPriority(
      '.card { color: blue }',
      'color',
      undefined,
      [],
      'color: red',
    )

    const analysis = project.inlineStyles?.[0]

    if (!analysis) {
      throw new Error('Expected inline style interpretation')
    }

    const result = rankContextualPropertyDeclarations(
      target,
      association,
      'color',
      project.componentStyleBoundaries,
      { inlineStyles: [analysis, { ...analysis }] },
    )

    expect(result.status).toBe('uncertain')
    expect(result.orderEstablished).toBe(true)
    expect(result.orderLimitations).toEqual([])
    expect(result.unresolvedInlineStyles).toHaveLength(1)
    expect(result.unresolvedInlineStyles[0]?.analysis.status).toBe('unsupported')
    expect(result.unresolvedInlineStyles[0]?.analysis.finding).toBe(analysis.finding)
    expect(result.leading?.declaration.value.trim()).toBe('blue')

    const explanations = explainContextualPriority(target, result)

    expect(explanations.filter(({ reason }) => reason.family === 'ordering-limitation')).toEqual([])

    expect(result.unresolvedInlineStyles[0]?.analysis.finding).toBeDefined()

    expectEducationalReferences(explanations[0], ['css.cascade', 'html.style-attribute'])

    expect(explanations[0]?.evidence).toContainEqual({
      kind: 'inline-style',
      inlineStyleKey: result.unresolvedInlineStyles[0]?.key,
      finding: result.unresolvedInlineStyles[0]?.analysis.finding,
      location: analysis.finding.location,
    })
  })

  it('preserves uncertainty even without stylesheet candidates', async () => {
    const result = await rank('', 'color', undefined, [], 'color: red', true)

    expect(result.status).toBe('uncertain')
    expect(result.leading).toBeUndefined()
    expect(result.unresolvedInlineStyles).toHaveLength(1)
  })

  it('does not introduce uncertainty when no inline style was authored', async () => {
    const result = await rank('.card { color: blue }', 'color', undefined, [], undefined, true)

    expect(result.status).toBe('established')
    expect(result.unresolvedInlineStyles).toEqual([])
  })
})
