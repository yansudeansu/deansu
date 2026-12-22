import { describe, expect, it } from 'vitest'

import { parseCssDocument } from '../src/parser.js'
import { createCssSourceReader } from '../src/source.js'
import { normalizeStylesheet } from '../src/stylesheet.js'

function normalize(content: string) {
  const document = {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }

  const { stylesheet } = parseCssDocument(document)

  if (!stylesheet) {
    throw new Error('Expected a CSS stylesheet')
  }

  return normalizeStylesheet(stylesheet, createCssSourceReader(document))
}

describe('normalizeStylesheet', () => {
  it('normalizes top-level rules in source order', () => {
    const result = normalize('.first { color: red; } .second {} .third { color: blue; }')

    expect(result.rules.map((rule) => rule.selectors[0]?.text)).toEqual([
      '.first',
      '.second',
      '.third',
    ])

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual([
      'first',
      'second',
      'third',
    ])

    expect(result.rules[1]?.declarations).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it('preserves declaration order across nested rules and conditions', () => {
    const result = normalize(`
.button {
  color: red;

  &:hover {
    color: blue;
  }

  @media (min-width: 600px) {
    padding: 1rem;

    & .icon {
      display: none;
    }
  }

  color: green;
}
`)

    expect(
      result.rules.map((rule) => ({
        selectors: rule.selectors.map((selector) => selector.text),
        origin: rule.selectorOrigin,
        declarations: rule.declarations.map(
          (declaration) => `${declaration.property}: ${declaration.value}`,
        ),
        conditions: rule.conditions.map((condition) => condition.kind),
      })),
    ).toEqual([
      {
        selectors: ['.button'],
        origin: 'authored',
        declarations: ['color: red'],
        conditions: [],
      },
      {
        selectors: ['&:hover'],
        origin: 'authored',
        declarations: ['color: blue'],
        conditions: [],
      },
      {
        selectors: ['.button'],
        origin: 'inherited',
        declarations: ['padding: 1rem'],
        conditions: ['media'],
      },
      {
        selectors: ['& .icon'],
        origin: 'authored',
        declarations: ['display: none'],
        conditions: ['media'],
      },
      {
        selectors: ['.button'],
        origin: 'inherited',
        declarations: ['color: green'],
        conditions: [],
      },
    ])

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['button', 'icon'])

    expect(result.diagnostics).toEqual([])
  })

  it('inherits selectors from the nearest enclosing authored rule', () => {
    const result = normalize(`
.outer {
  & .inner {
    @media screen {
      color: red;
    }
  }
}
`)

    const inherited = result.rules[2]

    expect(result.rules).toHaveLength(3)
    expect(inherited?.selectorOrigin).toBe('inherited')
    expect(inherited?.selectors.map((selector) => selector.text)).toEqual(['& .inner'])

    expect(
      inherited?.nesting?.map((context) => context.selectors.map((selector) => selector.text)),
    ).toEqual([['.outer'], ['& .inner']])

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['outer', 'inner'])
  })

  it('accumulates contexts without leaking them into sibling rules', () => {
    const result = normalize(`
@layer components {
  @media screen {
    @supports (display: grid) {
      @scope (.card) {
        .button { display: grid; }
      }
    }
  }
}

.unrelated { color: red; }
`)

    const [scoped, unrelated] = result.rules

    expect(scoped?.layers).toMatchObject([{ name: 'components' }])
    expect(scoped?.conditions.map((condition) => condition.kind)).toEqual(['media', 'supports'])
    expect(scoped?.scopes).toMatchObject([{ kind: 'css-scope' }])

    expect(unrelated?.conditions).toEqual([])
    expect(unrelated?.layers).toEqual([])
    expect(unrelated?.nesting).toEqual([])
    expect(unrelated?.scopes).toEqual([{ kind: 'global' }])

    expect(result.classDefinitions).toMatchObject([
      {
        name: 'button',
        scopes: [{ kind: 'css-scope' }],
      },
      {
        name: 'unrelated',
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it('preserves original selector locations for inherited declaration groups', () => {
    const content = '.button { @media screen { color: red; } }'
    const result = normalize(content)
    const [owner, inherited] = result.rules

    expect(inherited?.selectors).toEqual(owner?.selectors)

    expect(
      content.slice(inherited?.location.range.start.offset, inherited?.location.range.end.offset),
    ).toBe('color: red')

    expect(result.classDefinitions).toHaveLength(1)
    expect(result.classDefinitions[0]?.name).toBe('button')
    expect(result.classDefinitions[0]?.selectorLocation).toEqual(owner?.selectors[0]?.location)
  })

  it('does not interpret unsupported at-rule blocks as style rules', () => {
    const result = normalize(`
@import "base.css";
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
@font-face { font-family: Example; }
.button { color: red; }
`)

    expect(result.rules.map((rule) => rule.selectors[0]?.text)).toEqual(['.button'])
    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['button'])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-unsupported-at-rule',
        severity: 'info',
        message: 'At-rule @keyframes is not analyzed',
      },
      {
        code: 'css-unsupported-at-rule',
        severity: 'info',
        message: 'At-rule @font-face is not analyzed',
      },
    ])
  })

  it('normalizes valid declarations after recoverable syntax errors', () => {
    const result = normalize('.broken { color red; height: 1px; }')

    expect(result.rules[0]?.declarations).toMatchObject([
      {
        property: 'height',
        value: '1px',
      },
    ])

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual(['broken'])
  })

  it('handles empty stylesheets', () => {
    expect(normalize('')).toEqual({
      rules: [],
      classDefinitions: [],
      diagnostics: [],
    })
  })

  it('reports declaration groups without an enclosing rule during normalization', () => {
    const document = {
      uri: 'file:///styles.css',
      languageId: 'css',
      content: '.button { @media screen { color: red; } }',
    }

    const { stylesheet } = parseCssDocument(document)
    const owner = stylesheet?.children.toArray()[0]

    if (!stylesheet || owner?.type !== 'Rule') {
      throw new Error('Expected an enclosing CSS rule')
    }

    const result = normalizeStylesheet(
      {
        ...stylesheet,
        children: owner.block.children,
      },
      createCssSourceReader(document),
    )

    expect(result.rules).toEqual([])
    expect(result.classDefinitions).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        code: 'css-unowned-declaration',
        severity: 'warning',
      },
    ])
  })
})
