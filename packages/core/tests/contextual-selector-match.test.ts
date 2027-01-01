import type {
  MarkupClassEvidence,
  MarkupElement,
  SelectorCompound,
  SelectorTest,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { matchContextualSelectorPattern, matchSelectorPattern } from '../src/selector-match.js'

function element(evidence?: MarkupClassEvidence): MarkupElement {
  return {
    origin: 'implicit',
    structure: 'template',
    tagName: 'div',
    attributes: [],
    children: [],
    ...(evidence ? { classEvidence: evidence } : {}),
  }
}

function pattern(...tests: SelectorTest[]): readonly SelectorCompound[] {
  return [{ combinator: null, tests }]
}

function classTest(name: string): SelectorTest {
  return { kind: 'class', name }
}

const evidence: MarkupClassEvidence = {
  established: ['card'],
  possible: ['active'],
  complete: false,
}

describe('contextual selector matching', () => {
  it.each([
    ['card', 'match'],
    ['active', 'conditional'],
    ['hidden', 'uncertain'],
  ] as const)('evaluates class %s as %s', (name, expected) => {
    expect(matchContextualSelectorPattern(pattern(classTest(name)), [element(evidence)])).toBe(
      expected,
    )
  })

  it('establishes absence with complete class evidence', () => {
    expect(
      matchContextualSelectorPattern(pattern(classTest('hidden')), [
        element({ ...evidence, complete: true }),
      ]),
    ).toBe('no-match')
  })

  it('does not assume membership when evidence is unavailable', () => {
    expect(matchContextualSelectorPattern(pattern(classTest('card')), [element()])).toBe(
      'uncertain',
    )
  })

  it.each([
    ['active', 'conditional'],
    ['hidden', 'uncertain'],
  ] as const)('preserves %s through compound constraints', (name, expected) => {
    expect(
      matchContextualSelectorPattern(pattern(classTest('card'), classTest(name)), [
        element(evidence),
      ]),
    ).toBe(expected)
  })

  it('established absence excludes uncertain compounds', () => {
    expect(
      matchContextualSelectorPattern(pattern(classTest('active'), classTest('hidden')), [
        element({ ...evidence, complete: true }),
      ]),
    ).toBe('no-match')
  })

  it.each(['is', 'where'] as const)('preserves established alternatives through :%s', (name) => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'functional',
          name,
          selectors: [pattern(classTest('hidden')), pattern(classTest('card'))],
        }),
        [element(evidence)],
      ),
    ).toBe('match')
  })

  it.each([
    ['card', 'no-match'],
    ['active', 'conditional'],
    ['hidden', 'uncertain'],
  ] as const)('negates %s without losing uncertainty', (name, expected) => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'functional',
          name: 'not',
          selectors: [pattern(classTest(name))],
        }),
        [element(evidence)],
      ),
    ).toBe(expected)
  })

  it('preserves uncertainty through nested functional constraints', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'functional',
          name: 'not',
          selectors: [
            pattern({
              kind: 'functional',
              name: 'is',
              selectors: [pattern(classTest('hidden')), pattern(classTest('active'))],
            }),
          ],
        }),
        [element(evidence)],
      ),
    ).toBe('uncertain')
  })

  it.each(['child', 'descendant', 'adjacent-sibling', 'subsequent-sibling'] as const)(
    'does not establish authored template %s relationships',
    (combinator) => {
      const target = element(evidence)

      const parent: MarkupElement = {
        ...element(evidence),
        children: [target],
      }

      expect(
        matchContextualSelectorPattern(
          [
            { combinator: null, tests: [classTest('card')] },
            { combinator, tests: [classTest('card')] },
          ],
          [parent, target],
        ),
      ).toBe('uncertain')
    },
  )

  it('does not assume native element identity', () => {
    expect(
      matchContextualSelectorPattern(pattern({ kind: 'type', name: 'div' }), [element(evidence)]),
    ).toBe('uncertain')
  })

  it('does not establish document roots from template roots', () => {
    expect(matchContextualSelectorPattern(pattern({ kind: 'root' }), [element(evidence)])).toBe(
      'uncertain',
    )
  })

  it('preserves the legacy document matcher restriction', () => {
    expect(matchSelectorPattern(pattern(classTest('card')), [element(evidence)])).toBe(
      'unsupported',
    )
  })

  it('preserves unsupported missing selector patterns', () => {
    expect(matchContextualSelectorPattern(undefined, [element(evidence)])).toBe('unsupported')
  })

  it('rejects empty paths', () => {
    expect(matchContextualSelectorPattern(pattern(classTest('card')), [])).toBe('unsupported')
  })
})

describe('contextual document evidence', () => {
  function documentElement(
    tagName: string,
    children: readonly MarkupElement[] = [],
  ): MarkupElement {
    return {
      origin: 'implicit',
      structure: 'document',
      tagName,
      attributes: [],
      children,
      classEvidence: {
        established: [],
        possible: [],
        complete: true,
      },
    }
  }

  it('establishes native type constraints on a document path', () => {
    const target = documentElement('div')
    const root = documentElement('html', [target])

    expect(
      matchContextualSelectorPattern(pattern({ kind: 'type', name: 'DIV' }), [root, target]),
    ).toBe('match')
  })

  it('establishes a nonmatching native type', () => {
    const target = documentElement('div')
    const root = documentElement('html', [target])

    expect(
      matchContextualSelectorPattern(pattern({ kind: 'type', name: 'span' }), [root, target]),
    ).toBe('no-match')
  })

  it('does not establish document relationships from disconnected paths', () => {
    const target = documentElement('div')
    const root = documentElement('html')

    expect(
      matchContextualSelectorPattern(
        [
          {
            combinator: null,
            tests: [{ kind: 'type', name: 'html' }],
          },
          {
            combinator: 'child',
            tests: [{ kind: 'type', name: 'div' }],
          },
        ],
        [root, target],
      ),
    ).toBe('uncertain')
  })

  it('establishes connected document relationships', () => {
    const target = documentElement('div')
    const root = documentElement('html', [target])

    expect(
      matchContextualSelectorPattern(
        [
          {
            combinator: null,
            tests: [{ kind: 'type', name: 'html' }],
          },
          {
            combinator: 'child',
            tests: [{ kind: 'type', name: 'div' }],
          },
        ],
        [root, target],
      ),
    ).toBe('match')
  })

  it('does not infer document identity from an html tag alone', () => {
    const target: MarkupElement = {
      ...element(evidence),
      tagName: 'html',
    }

    expect(matchContextualSelectorPattern(pattern({ kind: 'root' }), [target])).toBe('uncertain')
  })

  it('does not apply HTML type matching to foreign elements', () => {
    const target: MarkupElement = {
      ...documentElement('linearGradient'),
      namespace: 'http://www.w3.org/2000/svg',
    }

    const root = documentElement('html', [target])

    expect(
      matchContextualSelectorPattern(pattern({ kind: 'type', name: 'lineargradient' }), [
        root,
        target,
      ]),
    ).toBe('no-match')
  })
})

describe('contextual class attribute constraints', () => {
  function token(value: string): SelectorTest {
    return {
      kind: 'attribute',
      name: 'class',
      operator: '~=',
      value,
      caseSensitivity: 'default',
    }
  }

  it.each([
    ['card', 'match'],
    ['active', 'conditional'],
    ['hidden', 'uncertain'],
  ] as const)('evaluates class token %s as %s', (name, expected) => {
    expect(matchContextualSelectorPattern(pattern(token(name)), [element(evidence)])).toBe(expected)
  })

  it('establishes absent tokens from complete evidence', () => {
    expect(
      matchContextualSelectorPattern(pattern(token('hidden')), [
        element({ ...evidence, complete: true }),
      ]),
    ).toBe('no-match')
  })

  it('supports explicit case-sensitive class token matching', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'attribute',
          name: 'class',
          operator: '~=',
          value: 'CARD',
          caseSensitivity: 'sensitive',
        }),
        [element({ ...evidence, complete: true })],
      ),
    ).toBe('no-match')
  })

  it('supports ASCII-insensitive class membership', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'attribute',
          name: 'class',
          operator: '~=',
          value: 'CARD',
          caseSensitivity: 'ascii-insensitive',
        }),
        [element(evidence)],
      ),
    ).toBe('match')
  })

  it('establishes class attribute presence from established membership', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'attribute',
          name: 'class',
          operator: null,
        }),
        [element(evidence)],
      ),
    ).toBe('match')
  })

  it('does not equate empty membership with attribute absence', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'attribute',
          name: 'class',
          operator: null,
        }),
        [
          element({
            established: [],
            possible: [],
            complete: true,
          }),
        ],
      ),
    ).toBe('uncertain')
  })

  it('does not infer serialized class values from membership', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'attribute',
          name: 'class',
          operator: '=',
          value: 'card active',
          caseSensitivity: 'default',
        }),
        [element(evidence)],
      ),
    ).toBe('uncertain')
  })

  it('preserves token uncertainty through functional selectors', () => {
    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'functional',
          name: 'not',
          selectors: [pattern(token('active'))],
        }),
        [element(evidence)],
      ),
    ).toBe('conditional')
  })
})

describe('contextual native element identity', () => {
  it.each([
    ['http://www.w3.org/1999/xhtml', 'div', 'DIV', 'match'],
    ['http://www.w3.org/1999/xhtml', 'div', 'span', 'no-match'],
    ['http://www.w3.org/2000/svg', 'linearGradient', 'linearGradient', 'match'],
    ['http://www.w3.org/2000/svg', 'linearGradient', 'lineargradient', 'no-match'],
    ['http://www.w3.org/1998/Math/MathML', 'mi', 'mi', 'match'],
    ['http://www.w3.org/1998/Math/MathML', 'mi', 'MI', 'no-match'],
  ] as const)(
    'matches namespace %s element %s against %s',
    (namespace, tagName, name, expected) => {
      const target: MarkupElement = {
        ...element(evidence),
        identity: 'native',
        namespace,
        tagName,
      }

      expect(matchContextualSelectorPattern(pattern({ kind: 'type', name }), [target])).toBe(
        expected,
      )
    },
  )

  it.each(['component', 'special', 'unknown'] as const)(
    'does not assume native type constraints for %s identity',
    (identity) => {
      const target: MarkupElement = {
        ...element(evidence),
        identity,
        namespace: 'http://www.w3.org/1999/xhtml',
      }

      expect(matchContextualSelectorPattern(pattern({ kind: 'type', name: 'div' }), [target])).toBe(
        'uncertain',
      )
    },
  )

  it.each([
    ['div', 'match'],
    ['DIV', 'uncertain'],
    ['span', 'no-match'],
  ] as const)(
    'evaluates native type %s without established namespace evidence',
    (name, expected) => {
      const target: MarkupElement = {
        ...element(evidence),
        identity: 'native',
      }

      expect(matchContextualSelectorPattern(pattern({ kind: 'type', name }), [target])).toBe(
        expected,
      )
    },
  )

  it('combines native type constraints with established class membership', () => {
    const target: MarkupElement = {
      ...element(evidence),
      identity: 'native',
      namespace: 'http://www.w3.org/1999/xhtml',
    }

    expect(
      matchContextualSelectorPattern(pattern({ kind: 'type', name: 'div' }, classTest('card')), [
        target,
      ]),
    ).toBe('match')
  })

  it('preserves conditional class membership on native elements', () => {
    const target: MarkupElement = {
      ...element(evidence),
      identity: 'native',
      namespace: 'http://www.w3.org/1999/xhtml',
    }

    expect(
      matchContextualSelectorPattern(pattern({ kind: 'type', name: 'div' }, classTest('active')), [
        target,
      ]),
    ).toBe('conditional')
  })

  it('does not establish ancestry from native identity alone', () => {
    const target: MarkupElement = {
      ...element(evidence),
      identity: 'native',
      namespace: 'http://www.w3.org/1999/xhtml',
    }

    const parent: MarkupElement = {
      ...target,
      children: [target],
    }

    expect(
      matchContextualSelectorPattern(
        [
          { combinator: null, tests: [{ kind: 'type', name: 'div' }] },
          { combinator: 'child', tests: [{ kind: 'type', name: 'div' }] },
        ],
        [parent, target],
      ),
    ).toBe('uncertain')
  })

  it('preserves the legacy matcher restriction for foreign elements', () => {
    const target: MarkupElement = {
      ...element(evidence),
      structure: 'document',
      identity: 'native',
      namespace: 'http://www.w3.org/2000/svg',
      tagName: 'circle',
    }

    const root: MarkupElement = {
      ...element(evidence),
      structure: 'document',
      tagName: 'html',
      children: [target],
    }

    expect(matchSelectorPattern(pattern({ kind: 'type', name: 'circle' }), [root, target])).toBe(
      'unsupported',
    )
  })
})

describe('contextual same-type structural membership', () => {
  const structuralEvidence = {
    presence: 'established',
    multiplicity: 'single',
    parent: 'established',
    children: 'established',
  } as const

  it.each([
    [[], 'match'],
    [['span'], 'match'],
    [['div'], 'uncertain'],
    [['DIV'], 'uncertain'],
  ] as const)('evaluates first-of-type with preceding native siblings %j', (names, expected) => {
    const target: MarkupElement = {
      ...element(evidence),
      identity: 'native',
      structuralEvidence,
    }

    const siblings: MarkupElement[] = names.map((tagName) => ({
      ...target,
      tagName,
    }))

    const parent: MarkupElement = {
      ...target,
      tagName: 'section',
      children: [...siblings, target],
    }

    expect(
      matchContextualSelectorPattern(
        pattern({
          kind: 'structural',
          selection: { kind: 'same-type' },
          constraint: {
            kind: 'position',
            direction: 'forward',
            a: 0,
            b: 1,
          },
        }),
        [parent, target],
      ),
    ).toBe(expected)
  })
})
