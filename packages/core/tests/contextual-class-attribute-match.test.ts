import type { MarkupClassEvidence, MarkupElement, SelectorAttributeTest } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchClassMembership } from '../src/class-membership-match.js'
import { matchContextualSelectorPattern } from '../src/selector-match.js'

const evidence: MarkupClassEvidence = {
  established: ['card', 'Éclair'],
  possible: ['active'],
  complete: true,
}

function matchAttribute(
  test: SelectorAttributeTest,
  classEvidence: MarkupClassEvidence = evidence,
) {
  const element: MarkupElement = {
    origin: 'implicit',
    structure: 'template',
    tagName: 'div',
    attributes: [],
    children: [],
    classEvidence,
  }

  return matchContextualSelectorPattern([{ combinator: null, tests: [test] }], [element])
}

describe('contextual class token comparisons', () => {
  it.each([
    ['CARD', 'match'],
    ['ACTIVE', 'conditional'],
    ['hidden', 'no-match'],
    ['éclair', 'no-match'],
    ['ÉCLAIR', 'match'],
  ] as const)('compares ASCII-insensitive token %s as %s', (name, expected) => {
    expect(matchClassMembership(name, evidence, true)).toBe(expected)

    expect(
      matchAttribute({
        kind: 'attribute',
        name: 'class',
        operator: '~=',
        value: name,
        caseSensitivity: 'ascii-insensitive',
      }),
    ).toBe(expected)
  })

  it.each(['', ' ', 'card active', 'card\tactive', 'card\nactive', 'card\ractive', 'card\factive'])(
    'excludes invalid class token %j',
    (name) => {
      expect(matchClassMembership(name, undefined)).toBe('no-match')

      expect(
        matchAttribute(
          {
            kind: 'attribute',
            name: 'class',
            operator: '~=',
            value: name,
            caseSensitivity: 'default',
          },
          { ...evidence, complete: false },
        ),
      ).toBe('no-match')
    },
  )

  it('preserves non-ASCII whitespace within class tokens', () => {
    expect(
      matchClassMembership('card\u00a0active', {
        established: ['card\u00a0active'],
        possible: [],
        complete: true,
      }),
    ).toBe('match')
  })

  it('preserves incomplete ASCII-insensitive membership', () => {
    expect(matchClassMembership('HIDDEN', { ...evidence, complete: false }, true)).toBe('uncertain')
  })

  it('retains explicit case-sensitive matching', () => {
    expect(
      matchAttribute({
        kind: 'attribute',
        name: 'class',
        operator: '~=',
        value: 'CARD',
        caseSensitivity: 'sensitive',
      }),
    ).toBe('no-match')
  })
})

describe('contextual class attribute presence', () => {
  const presence = {
    kind: 'attribute',
    name: 'class',
    operator: null,
  } as const

  it('establishes presence from established membership', () => {
    expect(matchAttribute(presence)).toBe('match')
  })

  it('preserves conditional presence from possible membership', () => {
    expect(
      matchAttribute(presence, {
        established: [],
        possible: ['active'],
        complete: true,
      }),
    ).toBe('conditional')
  })

  it('preserves incomplete presence evidence', () => {
    expect(
      matchAttribute(presence, {
        established: [],
        possible: ['active'],
        complete: false,
      }),
    ).toBe('uncertain')
  })

  it('does not equate empty membership with attribute absence', () => {
    expect(
      matchAttribute(presence, {
        established: [],
        possible: [],
        complete: true,
      }),
    ).toBe('uncertain')
  })

  it('does not infer serialized template attribute values', () => {
    expect(
      matchAttribute({
        kind: 'attribute',
        name: 'class',
        operator: '=',
        value: 'card',
        caseSensitivity: 'default',
      }),
    ).toBe('uncertain')
  })
})

describe('contextual document class serialization', () => {
  function matchDocumentAttribute(
    test: SelectorAttributeTest,
    value: string | undefined,
    classEvidence: MarkupClassEvidence,
  ) {
    const target: MarkupElement = {
      origin: 'implicit',
      structure: 'document',
      tagName: 'div',
      attributes: value === undefined ? [] : [{ name: 'class', value }],
      children: [],
      classEvidence,
    }

    const root: MarkupElement = {
      origin: 'implicit',
      structure: 'document',
      tagName: 'html',
      attributes: [],
      children: [target],
    }

    return matchContextualSelectorPattern([{ combinator: null, tests: [test] }], [root, target])
  }

  const complete: MarkupClassEvidence = {
    established: ['card', 'active'],
    possible: [],
    complete: true,
  }

  const empty: MarkupClassEvidence = {
    established: [],
    possible: [],
    complete: true,
  }

  it.each([
    ['=', 'card  active', 'match'],
    ['=', 'card active', 'no-match'],
    ['=', 'active card', 'no-match'],
    ['~=', 'card', 'match'],
    ['~=', 'active', 'match'],
    ['~=', 'hidden', 'no-match'],
    ['|=', 'card', 'no-match'],
    ['^=', 'card', 'match'],
    ['^=', 'active', 'no-match'],
    ['$=', 'active', 'match'],
    ['$=', 'card', 'no-match'],
    ['*=', 'd  a', 'match'],
    ['*=', 'd a', 'no-match'],
  ] as const)('compares serialized class using %s %j as %s', (operator, value, expected) => {
    expect(
      matchDocumentAttribute(
        {
          kind: 'attribute',
          name: 'class',
          operator,
          value,
          caseSensitivity: 'default',
        },
        'card  active',
        complete,
      ),
    ).toBe(expected)
  })

  it.each([
    ['', 'match'],
    [undefined, 'no-match'],
  ] as const)('distinguishes empty and absent class attributes: %j', (value, expected) => {
    expect(
      matchDocumentAttribute(
        {
          kind: 'attribute',
          name: 'class',
          operator: null,
        },
        value,
        empty,
      ),
    ).toBe(expected)
  })

  it.each([
    ['', 'match'],
    [undefined, 'no-match'],
  ] as const)('distinguishes empty and absent class values: %j', (value, expected) => {
    expect(
      matchDocumentAttribute(
        {
          kind: 'attribute',
          name: 'class',
          operator: '=',
          value: '',
          caseSensitivity: 'default',
        },
        value,
        empty,
      ),
    ).toBe(expected)
  })

  it('preserves explicit ASCII-insensitive serialization', () => {
    expect(
      matchDocumentAttribute(
        {
          kind: 'attribute',
          name: 'class',
          operator: '=',
          value: 'CARD  ACTIVE',
          caseSensitivity: 'ascii-insensitive',
        },
        'card  active',
        complete,
      ),
    ).toBe('match')
  })

  it('does not trust serialization with incomplete membership', () => {
    expect(
      matchDocumentAttribute(
        {
          kind: 'attribute',
          name: 'class',
          operator: '=',
          value: 'card  active',
          caseSensitivity: 'default',
        },
        'card  active',
        { ...complete, complete: false },
      ),
    ).toBe('uncertain')
  })

  it('does not trust serialization with possible additional classes', () => {
    expect(
      matchDocumentAttribute(
        {
          kind: 'attribute',
          name: 'class',
          operator: '=',
          value: 'card  active',
          caseSensitivity: 'default',
        },
        'card  active',
        { ...complete, possible: ['selected'] },
      ),
    ).toBe('uncertain')
  })
})
