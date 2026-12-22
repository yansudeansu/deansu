import type {
  SelectorSpecificity,
  SelectorSubject,
  StyleCondition,
  StyleRule,
  StyleScope,
  StyleSelector,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import { detectPotentialStyleConflicts } from '../src/index.js'
import { createDeclaration, createLocation } from './fixtures/custom-property.js'

interface RuleOptions {
  readonly uri?: string
  readonly offset?: number
  readonly subject?: SelectorSubject
  readonly specificity?: SelectorSpecificity
  readonly important?: boolean
  readonly conditions?: readonly StyleCondition[]
  readonly scopes?: readonly StyleScope[]
}

function createRule(
  text: string,
  property: string,
  value: string,
  options: RuleOptions = {},
): StyleRule {
  const uri = options.uri ?? 'file:///styles.css'
  const offset = options.offset ?? 0

  const selector: StyleSelector = {
    text,
    location: createLocation(uri, offset, offset + text.length),
    subject: options.subject ?? { pseudoElement: null },
    ...(options.specificity !== undefined ? { specificity: options.specificity } : {}),
    provenance: { kind: 'authored' },
  }

  const declaration = {
    ...createDeclaration(uri, property, value, offset + text.length + 3),
    important: options.important ?? false,
  }

  return {
    selectors: [selector],
    declarations: [declaration],
    conditions: options.conditions ?? [],
    scopes: options.scopes ?? [{ kind: 'global' }],
    layers: [],
    nesting: [],
    selectorOrigin: 'authored',
    location: createLocation(uri, offset, declaration.location.range.end.offset + 2),
    provenance: { kind: 'authored' },
  }
}

function createMediaCondition(mediaType: 'screen' | 'print'): StyleCondition {
  return {
    kind: 'media',
    text: `@media ${mediaType}`,
    mediaType,
    location: createLocation('file:///styles.css', 0, 20),
  }
}

describe('detectPotentialStyleConflicts', () => {
  it('handles an empty collection of style rules', () => {
    expect(detectPotentialStyleConflicts([])).toEqual([])
  })

  it('identifies competing declarations with inferred evidence and source locations', () => {
    const first = createRule('.button', 'color', 'red', {
      specificity: [0, 1, 0],
    })

    const second = createRule('.primary', 'color', 'blue', {
      specificity: [0, 1, 0],
      offset: 100,
    })

    expect(detectPotentialStyleConflicts([first, second])).toEqual([
      {
        first: {
          rule: first,
          selector: first.selectors[0],
          declaration: first.declarations[0],
        },
        second: {
          rule: second,
          selector: second.selectors[0],
          declaration: second.declarations[0],
        },
        overlappingProperties: ['color'],
        importance: 'equal',
        specificity: 'equal',
        conditionOverlap: 'unconditional',
        evidence: {
          kind: 'inferred',
          reason:
            'Selectors may affect the same styling subject and declare overlapping properties: color',
          locations: [
            first.selectors[0]?.location,
            first.declarations[0]?.location,
            second.selectors[0]?.location,
            second.declarations[0]?.location,
          ],
        },
      },
    ])
  })

  it('does not report declarations with unrelated properties', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.button', 'color', 'red'),
        createRule('.primary', 'background', 'blue', { offset: 100 }),
      ]),
    ).toEqual([])
  })

  it('does not report identical values for the same ordinary property', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.button', 'COLOR', 'red'),
        createRule('.primary', 'color', '  red ', { offset: 100 }),
      ]),
    ).toEqual([])
  })

  it('preserves significant custom property value differences', () => {
    const findings = detectPotentialStyleConflicts([
      createRule('.button', '--brand', ' red'),
      createRule('.primary', '--brand', 'red', { offset: 100 }),
    ])

    expect(findings.map((finding) => finding.overlappingProperties)).toEqual([['--brand']])
  })

  it('does not report identical custom property values', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.button', '--brand', ' red'),
        createRule('.primary', '--brand', ' red', { offset: 100 }),
      ]),
    ).toEqual([])
  })

  it('does not compare different case-sensitive custom property names', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.button', '--Brand', 'red'),
        createRule('.primary', '--brand', 'blue', { offset: 100 }),
      ]),
    ).toEqual([])
  })

  it('identifies shorthand and longhand overlap', () => {
    const findings = detectPotentialStyleConflicts([
      createRule('.card', 'margin', '1rem'),
      createRule('.active', 'margin-left', '2rem', { offset: 100 }),
    ])

    expect(findings.map((finding) => finding.overlappingProperties)).toEqual([['margin-left']])
  })

  it('reports overlapping shorthand pairs without duplicate findings', () => {
    const findings = detectPotentialStyleConflicts([
      createRule('.card', 'padding', '1rem'),
      createRule('.active', 'padding', '2rem', { offset: 100 }),
    ])

    expect(findings).toHaveLength(1)

    expect(findings[0]?.overlappingProperties).toEqual([
      'padding-bottom',
      'padding-left',
      'padding-right',
      'padding-top',
    ])
  })

  it.each([
    [{ typeName: 'button' }, { typeName: 'input' }],
    [{ id: 'first' }, { id: 'second' }],
    [{ pseudoElement: 'before' }, { pseudoElement: 'after' }],
    [{ pseudoElement: null }, { pseudoElement: 'before' }],
  ] satisfies readonly (readonly [SelectorSubject, SelectorSubject])[])(
    'does not report incompatible selector subjects: %j and %j',
    (first, second) => {
      expect(
        detectPotentialStyleConflicts([
          createRule('.first', 'color', 'red', { subject: first }),
          createRule('.second', 'color', 'blue', {
            subject: second,
            offset: 100,
          }),
        ]),
      ).toEqual([])
    },
  )

  it('compares importance separately from specificity', () => {
    const first = createRule('.button', 'color', 'red', {
      important: true,
      specificity: [0, 1, 0],
    })

    const second = createRule('#submit', 'color', 'blue', {
      specificity: [1, 0, 0],
      offset: 100,
    })

    expect(detectPotentialStyleConflicts([first, second])).toMatchObject([
      {
        importance: 'first',
        specificity: 'second',
      },
    ])

    expect(detectPotentialStyleConflicts([second, first])).toMatchObject([
      {
        importance: 'second',
        specificity: 'first',
      },
    ])
  })

  it('preserves unavailable specificity', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.button', 'color', 'red'),
        createRule('.primary', 'color', 'blue', {
          specificity: [0, 1, 0],
          offset: 100,
        }),
      ]),
    ).toMatchObject([
      {
        importance: 'equal',
        specificity: 'unknown',
      },
    ])
  })

  it('does not report incompatible required media types', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.card', 'color', 'red', {
          conditions: [createMediaCondition('screen')],
        }),
        createRule('.card', 'color', 'blue', {
          conditions: [createMediaCondition('print')],
          offset: 100,
        }),
      ]),
    ).toEqual([])
  })

  it('retains shared conditional styling contexts', () => {
    const conditions = [createMediaCondition('screen')]

    expect(
      detectPotentialStyleConflicts([
        createRule('.card', 'color', 'red', { conditions }),
        createRule('.active', 'color', 'blue', { conditions, offset: 100 }),
      ]),
    ).toMatchObject([{ conditionOverlap: 'shared-conditions' }])
  })

  it('retains potentially overlapping conditional contexts', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.card', 'color', 'red'),
        createRule('.active', 'color', 'blue', {
          conditions: [createMediaCondition('screen')],
          offset: 100,
        }),
      ]),
    ).toMatchObject([{ conditionOverlap: 'potentially-overlapping' }])
  })

  it('preserves the original scopes of both candidates', () => {
    const first = createRule('.card', 'color', 'red')

    const second = createRule('.active', 'color', 'blue', {
      offset: 100,
      scopes: [
        {
          kind: 'css-scope',
          text: '@scope (.container)',
          location: createLocation('file:///styles.css', 50, 70),
        },
      ],
    })

    const [conflict] = detectPotentialStyleConflicts([first, second])

    expect(conflict?.first.rule.scopes).toEqual(first.scopes)
    expect(conflict?.second.rule.scopes).toEqual(second.scopes)
  })

  it('does not infer conflicts from unavailable subject metadata', () => {
    const rule = createRule(':custom(.card)', 'color', 'red')

    const unsupported: StyleRule = {
      ...rule,
      selectors: [
        {
          text: ':custom(.card)',
          location: createLocation('file:///styles.css', 0, 14),
          provenance: { kind: 'authored' },
        },
      ],
    }

    expect(
      detectPotentialStyleConflicts([
        unsupported,
        createRule('.active', 'color', 'blue', { offset: 100 }),
      ]),
    ).toEqual([])
  })

  it('does not report a declaration competing with itself', () => {
    const rule = createRule('.button', 'color', 'red')

    const additionalSelector: StyleSelector = {
      text: '.primary',
      subject: { pseudoElement: null },
      location: createLocation('file:///styles.css', 20, 28),
      provenance: { kind: 'authored' },
    }

    expect(
      detectPotentialStyleConflicts([
        {
          ...rule,
          selectors: [...rule.selectors, additionalSelector],
        },
      ]),
    ).toEqual([])
  })

  it('compares distinct declarations within an individual rule', () => {
    const rule = createRule('.button', 'color', 'red')

    const findings = detectPotentialStyleConflicts([
      {
        ...rule,
        declarations: [
          ...rule.declarations,
          createDeclaration('file:///styles.css', 'color', 'blue', 50),
        ],
      },
    ])

    expect(findings).toHaveLength(1)
    expect(findings[0]?.first.selector).toEqual(findings[0]?.second.selector)
  })

  it('does not compare escaped properties without normalized metadata', () => {
    expect(
      detectPotentialStyleConflicts([
        createRule('.button', String.raw`c\6f lor`, 'red'),
        createRule('.primary', 'color', 'blue', { offset: 100 }),
      ]),
    ).toEqual([])
  })

  it('supports cross-document conflicts with deterministic ordering', () => {
    const first = createRule('.button', 'color', 'red', {
      uri: 'file:///first.css',
    })

    const second = createRule('.primary', 'color', 'blue', {
      uri: 'file:///second.css',
    })

    const third = createRule('.active', 'color', 'green', {
      uri: 'file:///third.css',
    })

    const rules = [first, second, third]
    const conflicts = detectPotentialStyleConflicts(rules)

    expect(
      conflicts.map(({ first, second }) => [first.selector.text, second.selector.text]),
    ).toEqual([
      ['.button', '.primary'],
      ['.button', '.active'],
      ['.primary', '.active'],
    ])

    expect(detectPotentialStyleConflicts(rules)).toEqual(conflicts)
  })
})
