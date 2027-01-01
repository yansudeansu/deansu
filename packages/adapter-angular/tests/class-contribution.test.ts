import {
  ASTWithSource,
  TmplAstRecursiveVisitor,
  parseTemplate,
  tmplAstVisitAll,
  type TmplAstBoundAttribute,
} from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import {
  classContributionEvidence,
  classifyClassOperations,
  createNgClassStringContribution,
  mergeAlternativeClassContributions,
  prependNgClassStringContribution,
  resolveClassContributions,
  resolveNativeClassEvidence,
  type ClassContribution,
  type ClassOperation,
} from '../src/class-contribution.js'

function contribution(
  entries: readonly (readonly [string, readonly ClassOperation[]])[],
  complete = true,
): ClassContribution {
  return {
    operations: new Map(entries),
    complete,
  }
}

describe('Angular class contributions', () => {
  it.each([
    [['enable'], ['disable'], ['disable']],
    [['enable'], ['defer'], ['enable']],
    [['disable'], ['enable'], ['enable']],
    [['disable'], ['defer'], ['disable']],
    [['defer'], ['defer'], ['defer']],
    [['enable'], ['enable', 'defer'], ['enable']],
    [['enable'], ['disable', 'defer'], ['disable', 'enable']],
    [['disable'], ['enable', 'defer'], ['enable', 'disable']],
  ] satisfies [ClassOperation[], ClassOperation[], ClassOperation[]][])(
    'resolves lower operations %j and higher operations %j',
    (lower, higher, expected) => {
      const result = resolveClassContributions(
        contribution([['card', lower]]),
        contribution([['card', higher]]),
      )

      expect(result.operations.get('card')).toEqual(expected)
      expect(result.complete).toBe(true)
    },
  )

  it('preserves independent class contributions', () => {
    const result = resolveClassContributions(
      contribution([['card', ['enable']]]),
      contribution([['active', ['enable']]]),
    )

    expect(classContributionEvidence(result)).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: true,
    })
  })

  it('retains explicit removal for subsequent resolution', () => {
    const result = resolveClassContributions(
      contribution([['card', ['enable']]]),
      contribution([['card', ['disable']]]),
    )

    expect(result.operations.get('card')).toEqual(['disable'])
    expect(classContributionEvidence(result)).toEqual({
      established: [],
      possible: [],
      complete: true,
    })
  })

  it('allows an incomplete higher contribution to override known names', () => {
    const result = resolveClassContributions(
      contribution([['card', ['enable']]]),
      contribution([], false),
    )

    expect(classContributionEvidence(result)).toEqual({
      established: [],
      possible: ['card'],
      complete: false,
    })
  })

  it('preserves explicit higher operations over incomplete lower contributions', () => {
    const result = resolveClassContributions(
      contribution([], false),
      contribution([['card', ['enable']]]),
    )

    expect(classContributionEvidence(result)).toEqual({
      established: ['card'],
      possible: [],
      complete: false,
    })
  })

  it('preserves shared membership across alternatives', () => {
    const result = mergeAlternativeClassContributions([
      contribution([
        ['card', ['enable']],
        ['active', ['enable']],
      ]),
      contribution([
        ['card', ['enable']],
        ['hidden', ['enable']],
      ]),
    ])

    expect(classContributionEvidence(result)).toEqual({
      established: ['card'],
      possible: ['active', 'hidden'],
      complete: true,
    })
  })

  it('distinguishes explicit removal from absent alternative contributions', () => {
    const result = mergeAlternativeClassContributions([
      contribution([['card', ['disable']]]),
      contribution([]),
    ])

    expect(result.operations.get('card')).toEqual(['disable', 'defer'])
    expect(result.complete).toBe(true)
  })

  it('preserves uncertainty from incomplete alternatives', () => {
    const result = mergeAlternativeClassContributions([
      contribution([['card', ['enable']]]),
      contribution([], false),
    ])

    expect(classContributionEvidence(result)).toEqual({
      established: [],
      possible: ['card'],
      complete: false,
    })
  })

  it('does not establish completeness without alternatives', () => {
    expect(classContributionEvidence(mergeAlternativeClassContributions([]))).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('does not mutate input contributions', () => {
    const lower = contribution([['card', ['enable']]])
    const higher = contribution([['card', ['disable', 'defer']]])

    resolveClassContributions(lower, higher)
    mergeAlternativeClassContributions([lower, higher])

    expect(lower.operations.get('card')).toEqual(['enable'])
    expect(higher.operations.get('card')).toEqual(['disable', 'defer'])
  })
})

class BindingCollector extends TmplAstRecursiveVisitor {
  readonly attributes: TmplAstBoundAttribute[] = []

  override visitBoundAttribute(attribute: TmplAstBoundAttribute): void {
    this.attributes.push(attribute)
  }
}

function parseExpression(expression: string) {
  const parsed = parseTemplate(
    `<div [class.active]="${expression}"></div>`,
    'file:///card.component.html',
    {
      preserveWhitespaces: true,
      alwaysAttemptHtmlToR3AstConversion: true,
    },
  )

  expect(parsed.errors ?? []).toEqual([])

  const bindings = new BindingCollector()

  tmplAstVisitAll(bindings, parsed.nodes)

  expect(bindings.attributes).toHaveLength(1)

  const wrapped = bindings.attributes[0]?.value

  if (!(wrapped instanceof ASTWithSource)) {
    throw new Error('Expected Angular expression source')
  }

  expect(wrapped.errors).toEqual([])

  return wrapped.ast
}

describe('Angular primitive class operations', () => {
  it.each([
    ['true', ['enable'], ['enable']],
    ['false', ['disable'], ['disable']],
    ['null', ['disable'], ['disable']],
    ['undefined', ['defer'], ['disable']],
    ['0', ['disable'], ['disable']],
    ['1', ['enable'], ['enable']],
    ["''", ['disable'], ['disable']],
    ["'active'", ['enable'], ['enable']],
    ["'false'", ['enable'], ['enable']],
    ['((true))', ['enable'], ['enable']],
    ['((undefined))', ['defer'], ['disable']],
    ['enabled', ['enable', 'disable', 'defer'], ['enable', 'disable']],
    ['state.enabled', ['enable', 'disable', 'defer'], ['enable', 'disable']],
  ] satisfies [string, ClassOperation[], ClassOperation[]][])(
    'classifies %j according to binding semantics',
    (expression, native, ngClass) => {
      const ast = parseExpression(expression)

      expect(classifyClassOperations(ast, 'native')).toEqual(native)
      expect(classifyClassOperations(ast, 'ng-class')).toEqual(ngClass)
    },
  )
})

describe('Native class membership precedence', () => {
  function baseline(...established: string[]) {
    return { established, possible: [], complete: true }
  }

  function binding(entries: [string, ('enable' | 'disable' | 'defer')[]][], complete = true) {
    return { operations: new Map(entries), complete }
  }

  it('combines static classes and native map contributions', () => {
    expect(
      resolveNativeClassEvidence(baseline('card'), [binding([['active', ['enable']]])], []),
    ).toEqual(baseline('card', 'active'))
  })

  it('allows native maps to disable static classes', () => {
    expect(
      resolveNativeClassEvidence(
        baseline('card', 'active'),
        [binding([['card', ['disable']]])],
        [],
      ),
    ).toEqual(baseline('active'))
  })

  it('preserves static fallback for deferred map entries', () => {
    expect(
      resolveNativeClassEvidence(baseline('card'), [binding([['card', ['defer']]])], []),
    ).toEqual(baseline('card'))
  })

  it('gives individual toggles priority over native maps', () => {
    expect(
      resolveNativeClassEvidence(
        baseline('card'),
        [
          binding([
            ['card', ['disable']],
            ['active', ['enable']],
          ]),
        ],
        [
          binding([
            ['card', ['enable']],
            ['active', ['disable']],
          ]),
        ],
      ),
    ).toEqual(baseline('card'))
  })

  it('preserves map fallback for deferred toggles', () => {
    expect(
      resolveNativeClassEvidence(
        baseline(),
        [binding([['card', ['enable']]])],
        [binding([['card', ['defer']]])],
      ),
    ).toEqual(baseline('card'))
  })

  it('preserves established toggles over incomplete native maps', () => {
    expect(
      resolveNativeClassEvidence(
        baseline('card'),
        [binding([], false)],
        [binding([['active', ['enable']]])],
      ),
    ).toEqual({
      established: ['active'],
      possible: ['card'],
      complete: false,
    })
  })

  it('preserves uncertainty for conditional toggles', () => {
    expect(
      resolveNativeClassEvidence(
        baseline('card'),
        [],
        [binding([['card', ['enable', 'disable', 'defer']]])],
      ),
    ).toEqual({
      established: [],
      possible: ['card'],
      complete: true,
    })
  })
})

describe('NgClass string contributions', () => {
  it.each([
    ['', []],
    ['   ', []],
    ['card', ['card']],
    ['card active', ['card', 'active']],
    [' card  active ', ['card', 'active']],
    ['card\tactive\nselected', ['card', 'active', 'selected']],
    ['card\r\nactive', ['card', 'active']],
    ['card\factive', ['card', 'active']],
    ['card\u000bactive', ['card', 'active']],
    ['card\u00a0active', ['card', 'active']],
    ['card\u2003active', ['card', 'active']],
    ['card card active', ['card', 'active']],
    ['card-active card_active', ['card-active', 'card_active']],
  ] satisfies [string, string[]][])(
    'preserves normalized directive string keys for %j',
    (value, names) => {
      const result = createNgClassStringContribution(value)
      const operations = new Map(names.map((name) => [name, ['enable']]))

      expect(result).toEqual({
        operations,
        complete: true,
        rawKeys: {
          operations,
          complete: true,
        },
      })

      expect(classContributionEvidence(result)).toEqual({
        established: names,
        possible: [],
        complete: true,
      })
    },
  )

  it('keeps normalized operations and raw-key storage independent', () => {
    const result = createNgClassStringContribution('card active')

    expect(result.rawKeys?.operations).not.toBe(result.operations)
  })
})

describe('NgClass string prefix contributions', () => {
  it.each([
    ['', ['active'], ['active']],
    ['card', ['active'], ['card', 'active']],
    ['card', ['card'], ['card']],
    ['card card', ['active'], ['card', 'active']],
    ['card\u00a0selected', ['active'], ['card', 'selected', 'active']],
    ['card selected', ['active', 'card'], ['card', 'selected', 'active']],
    ['card selected', ['selected', 'card'], ['card', 'selected']],
  ] satisfies [string, string[], string[]][])(
    'prepends %j to established string tokens %j',
    (prefix, names, expected) => {
      const result = prependNgClassStringContribution(
        prefix,
        createNgClassStringContribution(names.join(' ')),
      )

      expect(classContributionEvidence(result)).toEqual({
        established: expected,
        possible: [],
        complete: true,
      })
      expect(result.rawKeys?.operations).toEqual(result.operations)
      expect([...result.operations.keys()]).toEqual(expected)
      expect([...(result.rawKeys?.operations.keys() ?? [])]).toEqual(expected)
      expect(result.rawKeys?.complete).toBe(true)
    },
  )

  it('preserves established prefix tokens across conditional alternatives', () => {
    const alternatives = mergeAlternativeClassContributions([
      createNgClassStringContribution('card active'),
      createNgClassStringContribution('inactive'),
    ])

    const result = prependNgClassStringContribution('card', alternatives)

    expect(result.operations.get('card')).toEqual(['enable'])
    expect(result.rawKeys?.operations.get('card')).toEqual(['enable'])
    expect(classContributionEvidence(result)).toEqual({
      established: ['card'],
      possible: ['active', 'inactive'],
      complete: true,
    })
  })

  it('preserves incompleteness without weakening known prefix operations', () => {
    const incomplete: ClassContribution = {
      operations: new Map([['active', ['enable']]]),
      complete: false,
      rawKeys: {
        operations: new Map([['active', ['enable']]]),
        complete: false,
      },
    }

    const result = prependNgClassStringContribution('card', incomplete)

    expect(classContributionEvidence(result)).toEqual({
      established: ['card', 'active'],
      possible: [],
      complete: false,
    })
    expect(result.rawKeys?.complete).toBe(false)
    expect(result.rawKeys?.operations.get('card')).toEqual(['enable'])
  })

  it('preserves independent raw-key evidence', () => {
    const input: ClassContribution = {
      operations: new Map([['active', ['enable']]]),
      complete: true,
      rawKeys: {
        operations: new Map([['active selected', ['enable']]]),
        complete: false,
      },
    }

    const result = prependNgClassStringContribution('card', input)

    expect(result.operations.has('active selected')).toBe(false)
    expect(result.rawKeys?.operations.get('active selected')).toEqual(['enable'])
    expect(result.rawKeys?.operations.has('active')).toBe(false)
    expect(result.rawKeys?.operations.get('card')).toEqual(['enable'])
    expect([...result.operations.keys()]).toEqual(['card', 'active'])
    expect([...(result.rawKeys?.operations.keys() ?? [])]).toEqual(['card', 'active selected'])
    expect(result.complete).toBe(true)
    expect(result.rawKeys?.complete).toBe(false)
  })

  it('does not fabricate complete raw-key evidence when unavailable', () => {
    const result = prependNgClassStringContribution('card', contribution([['active', ['enable']]]))

    expect(result.rawKeys).toEqual({
      operations: new Map([['card', ['enable']]]),
      complete: false,
    })
  })

  it('does not mutate or alias input operation maps', () => {
    const input = createNgClassStringContribution('active')
    const result = prependNgClassStringContribution('card', input)

    expect(input.operations.has('card')).toBe(false)
    expect(input.rawKeys?.operations.has('card')).toBe(false)
    expect(result.operations).not.toBe(input.operations)
    expect(result.rawKeys?.operations).not.toBe(input.rawKeys?.operations)
    expect(result.rawKeys?.operations).not.toBe(result.operations)
  })
})
