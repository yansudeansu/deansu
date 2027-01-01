import { parseExpression } from '@babel/parser'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { analyzeClassExpression, extractClassExpression } from '../src/class-expression.js'
import { createJSXStringMapper } from '../src/jsx-string.js'
import { createReactSource } from '../src/source.js'

type ReactLanguage = 'javascriptreact' | 'typescriptreact'

function analyze(content: string, languageId: ReactLanguage) {
  const document: SourceDocument = {
    uri: 'file:///Example',
    languageId,
    content,
  }

  const expression = parseExpression(content, {
    plugins: languageId === 'typescriptreact' ? ['jsx', 'typescript'] : ['jsx'],
  })

  const source = createReactSource(document)
  const mapString = createJSXStringMapper()
  const result = analyzeClassExpression(expression, source, mapString)

  expect(result.references).toEqual(extractClassExpression(expression, source, mapString))

  return result
}

describe.each(['javascriptreact', 'typescriptreact'] as const)(
  'React class expression completeness in %s',
  (languageId) => {
    it.each([
      ["'card'", ['card']],
      ["'card active'", ['card', 'active']],
      ["''", []],
      ["'   '", []],
      ['`card active`', ['card', 'active']],
      ["'card' + ' active'", ['card', 'active']],
      ["('card')", ['card']],
    ] as const)('establishes complete static references for %s', (expression, names) => {
      const result = analyze(expression, languageId)

      expect(result.evidence.complete).toBe(true)
      expect(result.references).toHaveLength(names.length)
      expect(result.references).toMatchObject(names.map((name) => ({ kind: 'static', name })))
    })

    it('accounts for both branches of a conditional expression', () => {
      const result = analyze("enabled ? 'card' : 'active'", languageId)

      expect(result.evidence.complete).toBe(true)
      expect(result.references).toMatchObject([
        { kind: 'possible', name: 'card' },
        { kind: 'possible', name: 'active' },
      ])
    })

    it.each([
      'classes',
      'getClasses()',
      "enabled && 'card'",
      "classes || 'card'",
      "enabled ? 'card' : classes",
      '`card ${variant}`',
      "'card ' + variant",
    ])('retains incomplete evidence for %s', (expression) => {
      const result = analyze(expression, languageId)

      expect(result.evidence.complete).toBe(false)
      expect(result.references.some((reference) => reference.kind === 'unresolved')).toBe(true)
    })

    it('preserves established tokens in incomplete string compositions', () => {
      const result = analyze('`card ${variant}`', languageId)

      expect(result.evidence.complete).toBe(false)
      expect(result.references).toMatchObject([
        { kind: 'static', name: 'card' },
        { kind: 'unresolved', expression: 'variant' },
      ])
    })
  },
)

describe('TypeScript class expression completeness', () => {
  it.each([
    "'card' as const",
    "'card' satisfies string",
    "('card')!",
    "('card' as string) + ' active'",
  ])('preserves completeness through TypeScript syntax: %s', (expression) => {
    const result = analyze(expression, 'typescriptreact')

    expect(result.evidence.complete).toBe(true)
    expect(result.references).toContainEqual(
      expect.objectContaining({ kind: 'static', name: 'card' }),
    )
  })

  it('does not infer runtime membership from a type assertion', () => {
    const result = analyze("classes as 'card'", 'typescriptreact')

    expect(result.evidence.complete).toBe(false)
    expect(result.references).toMatchObject([{ kind: 'unresolved', expression: 'classes' }])
  })
})

describe('React class expression source mapping', () => {
  it('does not report complete empty evidence when locations are unavailable', () => {
    const expression = parseExpression("'card'")
    delete expression.start
    delete expression.end

    const source = createReactSource({
      uri: 'file:///Example.jsx',
      languageId: 'javascriptreact',
      content: "'card'",
    })

    expect(analyzeClassExpression(expression, source, createJSXStringMapper())).toEqual({
      references: [],
      evidence: {
        established: [],
        possible: [],
        complete: false,
      },
    })
  })
})

describe.each(['javascriptreact', 'typescriptreact'] as const)(
  'React class membership evidence in %s',
  (languageId) => {
    it.each([
      ["'card card active'", ['card', 'active'], [], true],
      ["''", [], [], true],
      ['null', [], [], true],
      ['false', [], [], true],
      ['true', [], [], true],
      ["enabled ? 'card active' : 'card inactive'", ['card'], ['active', 'inactive'], true],
      ["enabled ? 'card' : 'card'", ['card'], [], true],
      ["enabled ? 'card' : null", [], ['card'], true],
      ["enabled ? 'card' : classes", [], ['card'], false],
      ["enabled ? 'card' : `card ${variant}`", ['card'], [], false],
      ['`card ${variant}`', ['card'], [], false],
      ['`card-${variant}`', [], [], false],
      ["enabled && 'card'", [], ['card'], false],
      ["classes || 'card'", [], ['card'], false],
      ["classes ?? 'card'", [], ['card'], false],
      ["outer ? (inner ? 'card a' : 'card b') : 'card c'", ['card'], ['a', 'b', 'c'], true],
    ] as const)(
      'establishes membership evidence for %s',
      (expression, established, possible, complete) => {
        expect(analyze(expression, languageId).evidence).toEqual({
          established,
          possible,
          complete,
        })
      },
    )

    it('preserves possible reference certainty for established shared membership', () => {
      const result = analyze("enabled ? 'card' : 'card'", languageId)

      expect(result.evidence.established).toEqual(['card'])
      expect(result.references).toMatchObject([
        { kind: 'possible', name: 'card' },
        { kind: 'possible', name: 'card' },
      ])
    })

    it.each(['null', 'true', 'false'])(
      'preserves unresolved reference discovery for %s',
      (expression) => {
        const result = analyze(expression, languageId)

        expect(result.references).toMatchObject([{ kind: 'unresolved', expression }])
        expect(result.evidence.complete).toBe(true)
      },
    )
  },
)

describe('TypeScript class membership evidence', () => {
  it.each(["'card' as const", "'card' satisfies string", "('card')!"])(
    'preserves established membership through %s',
    (expression) => {
      expect(analyze(expression, 'typescriptreact').evidence).toEqual({
        established: ['card'],
        possible: [],
        complete: true,
      })
    },
  )
})

describe.each(['javascriptreact', 'typescriptreact'] as const)(
  'React primitive branch membership in %s',
  (languageId) => {
    it.each([
      ["true && 'card'", ['card'], [], true],
      ["false && 'card'", [], [], true],
      ["null && 'card'", [], [], true],
      ["'' && 'card'", [], [], true],
      ["'enabled' && 'card'", ['card'], [], true],
      ["1 && 'card'", ['card'], [], true],
      ["0 && 'card'", [], [], false],
      ["'' || 'card'", ['card'], [], true],
      ["'card' || 'other'", ['card'], [], true],
      ["false || 'card'", ['card'], [], true],
      ["null || 'card'", ['card'], [], true],
      ["null ?? 'card'", ['card'], [], true],
      ["false ?? 'card'", [], [], true],
      ["'' ?? 'card'", [], [], true],
      ["'card' ?? 'other'", ['card'], [], true],
      ["true ? 'card' : 'other'", ['card'], [], true],
      ["false ? 'card' : 'other'", ['other'], [], true],
      ["null ? 'card' : 'other'", ['other'], [], true],
      ["true ? 'card' : classes", ['card'], [], true],
      ['false && classes', [], [], true],
      ["'card' || classes", ['card'], [], true],
      ["enabled && 'card'", [], ['card'], false],
      ["undefined ?? 'card'", [], ['card'], false],
    ] as const)(
      'resolves supported primitive branches for %s',
      (expression, established, possible, complete) => {
        expect(analyze(expression, languageId).evidence).toEqual({
          established,
          possible,
          complete,
        })
      },
    )

    it('preserves authored logical AND references', () => {
      const result = analyze("true && 'card'", languageId)

      expect(result.references).toMatchObject([
        { kind: 'unresolved', expression: 'true' },
        { kind: 'possible', name: 'card' },
      ])
    })

    it('preserves references from unselected conditional branches', () => {
      const result = analyze("true ? 'card' : 'other'", languageId)

      expect(result.references).toMatchObject([
        { kind: 'possible', name: 'card' },
        { kind: 'possible', name: 'other' },
      ])
    })
  },
)

describe('TypeScript primitive branch membership', () => {
  it.each([
    "(true as boolean) && 'card'",
    "(true satisfies boolean) && 'card'",
    "(true)! && 'card'",
    "(null as null) ?? 'card'",
  ])('preserves primitive evidence through %s', (expression) => {
    expect(analyze(expression, 'typescriptreact').evidence).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })
})
