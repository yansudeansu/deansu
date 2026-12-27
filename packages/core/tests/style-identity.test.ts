import type { SourceDocument, StyleScope } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createSourceLocationResolver } from '../src/source.js'
import {
  getContextualDeclarationKey,
  getDeclarationSourceKey,
  getSourceLocationKey,
  getStyleScopesKey,
} from '../src/style-identity.js'
import { createStylingResult } from './fixtures/document-analysis.js'

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

const location = createSourceLocationResolver(stylesheet)(0, 4)

function componentScope(name: string): StyleScope {
  return {
    kind: 'component',
    owner: createSourceLocationResolver({
      uri: `file:///project/${name}.vue`,
      languageId: 'vue',
      content: 'card',
    })(0, 4),
  }
}

const cardScope = componentScope('Card')
const badgeScope = componentScope('Badge')
const globalScope = { kind: 'global' } as const
const unknownScope = { kind: 'unknown' } as const

function createDeclaration() {
  const declaration = createStylingResult(stylesheet).rules[0]?.declarations[0]

  if (!declaration) {
    throw new Error('Expected a fixture declaration')
  }

  return declaration
}

describe('Source location identity', () => {
  it('identifies equivalent locations independently of object identity', () => {
    const equivalent = createSourceLocationResolver(stylesheet)(0, 4)

    expect(equivalent).not.toBe(location)
    expect(getSourceLocationKey(equivalent)).toBe(getSourceLocationKey(location))
  })

  it('distinguishes document URIs', () => {
    expect(
      getSourceLocationKey({
        ...location,
        uri: 'file:///project/other.css',
      }),
    ).not.toBe(getSourceLocationKey(location))
  })

  it('distinguishes source ranges', () => {
    const resolve = createSourceLocationResolver(stylesheet)

    expect(getSourceLocationKey(resolve(1, 4))).not.toBe(getSourceLocationKey(location))
    expect(getSourceLocationKey(resolve(0, 3))).not.toBe(getSourceLocationKey(location))
  })
})

describe('Styling scope identity', () => {
  it('distinguishes absent, global and unknown scopes', () => {
    const keys = [
      getStyleScopesKey([]),
      getStyleScopesKey([globalScope]),
      getStyleScopesKey([unknownScope]),
    ]

    expect(new Set(keys).size).toBe(3)
  })

  it('identifies equivalent component scopes', () => {
    expect(getStyleScopesKey([componentScope('Card')])).toBe(getStyleScopesKey([cardScope]))
  })

  it('distinguishes independent component owners', () => {
    expect(getStyleScopesKey([cardScope])).not.toBe(getStyleScopesKey([badgeScope]))
  })

  it('distinguishes component owner ranges within the same document', () => {
    const first: StyleScope = {
      kind: 'component',
      owner: location,
    }

    const second: StyleScope = {
      kind: 'component',
      owner: createSourceLocationResolver(stylesheet)(1, 4),
    }

    expect(getStyleScopesKey([first])).not.toBe(getStyleScopesKey([second]))
  })

  it('distinguishes CSS Module URIs', () => {
    const first: StyleScope = {
      kind: 'css-module',
      moduleUri: 'file:///project/card.module.css',
    }

    const second: StyleScope = {
      kind: 'css-module',
      moduleUri: 'file:///project/badge.module.css',
    }

    expect(getStyleScopesKey([first])).toBe(getStyleScopesKey([{ ...first }]))
    expect(getStyleScopesKey([first])).not.toBe(getStyleScopesKey([second]))
  })

  it('distinguishes authored CSS scope text and locations', () => {
    const scope = {
      kind: 'css-scope',
      text: '(.card)',
      location,
    } as const

    const key = getStyleScopesKey([scope])

    expect(getStyleScopesKey([{ ...scope }])).toBe(key)
    expect(getStyleScopesKey([{ ...scope, text: '(.badge)' }])).not.toBe(key)
    expect(
      getStyleScopesKey([
        {
          ...scope,
          location: createSourceLocationResolver(stylesheet)(1, 4),
        },
      ]),
    ).not.toBe(key)
  })

  it('distinguishes shadow roots with independent owners', () => {
    const first: StyleScope = {
      kind: 'shadow-root',
      owner: location,
    }

    const second: StyleScope = {
      kind: 'shadow-root',
      owner: {
        ...location,
        uri: 'file:///project/other.css',
      },
    }

    expect(getStyleScopesKey([first])).toBe(getStyleScopesKey([{ ...first }]))
    expect(getStyleScopesKey([first])).not.toBe(getStyleScopesKey([second]))
  })

  it('distinguishes owned and ownerless shadow roots', () => {
    expect(getStyleScopesKey([{ kind: 'shadow-root' }])).not.toBe(
      getStyleScopesKey([{ kind: 'shadow-root', owner: location }]),
    )
  })

  it('preserves scope order and repeated boundaries', () => {
    expect(getStyleScopesKey([cardScope, unknownScope])).not.toBe(
      getStyleScopesKey([unknownScope, cardScope]),
    )
    expect(getStyleScopesKey([cardScope, cardScope])).not.toBe(getStyleScopesKey([cardScope]))
  })

  it('distinguishes all supported scope kinds', () => {
    const scopes: readonly StyleScope[] = [
      globalScope,
      cardScope,
      { kind: 'css-module', moduleUri: stylesheet.uri },
      { kind: 'css-scope', text: '(.card)', location },
      { kind: 'shadow-root', owner: location },
      unknownScope,
    ]

    expect(new Set(scopes.map((scope) => getStyleScopesKey([scope]))).size).toBe(scopes.length)
  })
})

describe('Declaration identity', () => {
  it('identifies independently created declarations from the same source', () => {
    expect(getDeclarationSourceKey(createDeclaration())).toBe(
      getDeclarationSourceKey(createDeclaration()),
    )
  })

  it('distinguishes property names at the same source location', () => {
    const declaration = createDeclaration()

    expect(
      getDeclarationSourceKey({
        ...declaration,
        property: '--other',
      }),
    ).not.toBe(getDeclarationSourceKey(declaration))
  })

  it('distinguishes declaration source locations', () => {
    const declaration = createDeclaration()

    expect(
      getDeclarationSourceKey({
        ...declaration,
        location: createSourceLocationResolver(stylesheet)(1, 4),
      }),
    ).not.toBe(getDeclarationSourceKey(declaration))
  })

  it('identifies equivalent contextual declarations', () => {
    expect(getContextualDeclarationKey(createDeclaration(), [cardScope])).toBe(
      getContextualDeclarationKey(createDeclaration(), [componentScope('Card')]),
    )
  })

  it('distinguishes contextual instances of the same authored declaration', () => {
    const declaration = createDeclaration()

    const keys = [
      getContextualDeclarationKey(declaration, [globalScope]),
      getContextualDeclarationKey(declaration, [cardScope]),
      getContextualDeclarationKey(declaration, [badgeScope]),
    ]

    expect(new Set(keys).size).toBe(3)
  })

  it('distinguishes different declarations within the same context', () => {
    const declaration = createDeclaration()

    expect(getContextualDeclarationKey(declaration, [cardScope])).not.toBe(
      getContextualDeclarationKey({ ...declaration, property: '--other' }, [cardScope]),
    )
  })
})
