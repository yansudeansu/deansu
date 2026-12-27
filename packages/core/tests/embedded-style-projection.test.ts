import type {
  EmbeddedStyleBlock,
  SourceDocument,
  StyleScope,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { projectEmbeddedStylingResult } from '../src/embedded-style-projection.js'
import { createSourceLocationResolver } from '../src/index.js'

function createFixture() {
  const prefix = '<style scoped>\n'
  const content = '.card { --brand: red; color: var(--brand); }'

  const document: SourceDocument = {
    uri: 'file:///Card.vue',
    languageId: 'vue',
    content: `${prefix}${content}\n</style>`,
  }

  const fragment: SourceDocument = {
    uri: 'file:///Card.vue.embedded.css',
    languageId: 'css',
    content,
  }

  const original = createSourceLocationResolver(document)
  const local = createSourceLocationResolver(fragment)
  const owner = original(0, document.content.length)
  const componentScope: StyleScope = { kind: 'component', owner }

  const block: EmbeddedStyleBlock = {
    languageId: 'css',
    location: original(prefix.length, prefix.length + content.length),
    scopes: [componentScope],
  }

  const provenance = { kind: 'authored' as const }
  const selector = {
    text: '.card',
    location: local(0, 5),
    provenance,
  }

  const declaration = {
    property: '--brand',
    value: 'red',
    important: false,
    location: local(8, 21),
    propertyLocation: local(8, 15),
    valueLocation: local(17, 20),
    provenance,
  }

  const referenceDeclaration = {
    property: 'color',
    value: 'var(--brand)',
    important: false,
    location: local(22, 42),
    provenance,
  }

  const context = {
    selectors: [selector],
    conditions: [],
    scopes: [{ kind: 'global' as const }],
    location: local(0, content.length),
  }

  const result: StylingAnalysisResult = {
    documentUri: fragment.uri,
    status: 'complete',
    diagnostics: [],
    rules: [
      {
        ...context,
        declarations: [declaration, referenceDeclaration],
        provenance,
      },
    ],
    classDefinitions: [
      {
        name: 'card',
        location: selector.location,
        selectorLocation: selector.location,
        scopes: context.scopes,
        provenance,
      },
    ],
    customProperties: {
      definitions: [
        {
          name: '--brand',
          location: declaration.propertyLocation,
          declaration,
          context,
        },
      ],
      references: [
        {
          name: '--brand',
          location: local(33, 40),
          functionLocation: local(29, 41),
          declaration: referenceDeclaration,
          context,
        },
      ],
    },
  }

  return {
    document,
    fragment,
    block,
    result,
    componentScope,
    original,
    local,
    offset: prefix.length,
  }
}

describe('projectEmbeddedStylingResult', () => {
  it('projects findings into the original document', () => {
    const { document, fragment, block, result, original, offset } = createFixture()

    const projected = projectEmbeddedStylingResult(document, fragment, block, result)

    expect(projected.documentUri).toBe(document.uri)
    expect(projected.status).toBe(result.status)
    expect(projected.classDefinitions[0]?.location).toEqual(original(offset, offset + 5))
    expect(projected.rules[0]?.declarations[0]?.propertyLocation).toEqual(
      original(offset + 8, offset + 15),
    )
    expect(projected.customProperties?.definitions[0]?.location).toEqual(
      original(offset + 8, offset + 15),
    )
    expect(projected.customProperties?.references[0]?.functionLocation).toEqual(
      original(offset + 29, offset + 41),
    )
  })

  it('applies component ownership consistently across styling findings', () => {
    const { document, fragment, block, result, componentScope } = createFixture()

    const projected = projectEmbeddedStylingResult(document, fragment, block, result)

    expect(projected.rules[0]?.scopes).toEqual([componentScope])
    expect(projected.classDefinitions[0]?.scopes).toEqual([componentScope])
    expect(projected.customProperties?.definitions[0]?.context.scopes).toEqual([componentScope])
    expect(projected.customProperties?.references[0]?.context.scopes).toEqual([componentScope])
  })

  it('preserves additional stylesheet boundaries', () => {
    const { document, fragment, block, result, componentScope, local, original, offset } =
      createFixture()
    const rule = result.rules[0]

    if (!rule) {
      throw new Error('Expected a style rule')
    }

    const scope: StyleScope = {
      kind: 'css-scope',
      text: '.card',
      location: local(0, 5),
    }

    const projected = projectEmbeddedStylingResult(document, fragment, block, {
      ...result,
      rules: [{ ...rule, scopes: [scope] }],
    })

    expect(projected.rules[0]?.scopes).toEqual([
      componentScope,
      {
        ...scope,
        location: original(offset, offset + 5),
      },
    ])
  })

  it.each([
    {
      outer: [{ kind: 'global' }],
      inner: [{ kind: 'global' }],
      expected: [{ kind: 'global' }],
    },
    {
      outer: [{ kind: 'unknown' }],
      inner: [{ kind: 'global' }],
      expected: [{ kind: 'unknown' }],
    },
    {
      outer: [],
      inner: [],
      expected: [],
    },
    {
      outer: [],
      inner: [{ kind: 'global' }],
      expected: [{ kind: 'global' }],
    },
    {
      outer: [{ kind: 'global' }],
      inner: [{ kind: 'unknown' }],
      expected: [{ kind: 'unknown' }],
    },
  ] satisfies {
    outer: readonly StyleScope[]
    inner: readonly StyleScope[]
    expected: readonly StyleScope[]
  }[])('composes scopes: $outer + $inner', ({ outer, inner, expected }) => {
    const { document, fragment, block, result } = createFixture()
    const rule = result.rules[0]

    if (!rule) {
      throw new Error('Expected a style rule')
    }

    const projected = projectEmbeddedStylingResult(
      document,
      fragment,
      { ...block, scopes: outer },
      { ...result, rules: [{ ...rule, scopes: inner }] },
    )

    expect(projected.rules[0]?.scopes).toEqual(expected)
  })

  it('preserves failed results and unavailable optional findings', () => {
    const { document, fragment, block, local, original, offset } = createFixture()

    const projected = projectEmbeddedStylingResult(document, fragment, block, {
      documentUri: fragment.uri,
      status: 'failed',
      diagnostics: [
        {
          code: 'example-error',
          severity: 'error',
          message: 'Example failure',
          source: 'example',
          location: local(0, 5),
        },
      ],
      rules: [],
      classDefinitions: [],
    })

    expect(projected.status).toBe('failed')
    expect(projected.diagnostics[0]?.location).toEqual(original(offset, offset + 5))
    expect(projected.rules).toEqual([])
    expect(projected).not.toHaveProperty('customProperties')
  })

  it('preserves diagnostic locations belonging to other source documents', () => {
    const { document, fragment, block, result, local, original, offset } = createFixture()

    const external: SourceDocument = {
      uri: 'file:///shared.css',
      languageId: 'css',
      content: '.shared {}',
    }

    const externalLocation = createSourceLocationResolver(external)(0, 7)

    const projected = projectEmbeddedStylingResult(document, fragment, block, {
      ...result,
      status: 'partial',
      diagnostics: [
        {
          code: 'local-warning',
          severity: 'warning',
          message: 'Local diagnostic',
          source: 'example',
          location: local(0, 5),
        },
        {
          code: 'external-warning',
          severity: 'warning',
          message: 'External diagnostic',
          source: 'example',
          location: externalLocation,
        },
      ],
    })

    expect(projected.diagnostics.map(({ location }) => location)).toEqual([
      original(offset, offset + 5),
      externalLocation,
    ])
  })

  it('does not mutate the original findings or framework scopes', () => {
    const { document, fragment, block, result } = createFixture()
    const original = JSON.stringify({ block, result })

    const projected = projectEmbeddedStylingResult(document, fragment, block, result)

    expect(JSON.stringify({ block, result })).toBe(original)
    expect(Object.isFrozen(projected)).toBe(true)
    expect(Object.isFrozen(projected.rules)).toBe(true)
    expect(Object.isFrozen(projected.rules[0]?.scopes)).toBe(true)
    expect(Object.isFrozen(block.scopes)).toBe(false)
  })

  it('rejects results belonging to another fragment', () => {
    const { document, fragment, block, result } = createFixture()

    expect(() =>
      projectEmbeddedStylingResult(document, fragment, block, {
        ...result,
        documentUri: 'file:///other.css',
      }),
    ).toThrow('Styling result belongs to a different source fragment')
  })

  it('rejects mismatched styling languages', () => {
    const { document, fragment, block, result } = createFixture()

    expect(() =>
      projectEmbeddedStylingResult(document, { ...fragment, languageId: 'scss' }, block, result),
    ).toThrow('Embedded source language does not match the style block')
  })

  it('rejects fragments that do not match the original source', () => {
    const { document, fragment, block, result } = createFixture()

    expect(() =>
      projectEmbeddedStylingResult(document, { ...fragment, content: '.other {}' }, block, result),
    ).toThrow('Embedded source does not match the original document')
  })
})

describe('Embedded stylesheet import projection', () => {
  it('preserves import metadata and original source locations', () => {
    const prefix = '<style scoped>\n'
    const content = '@import "./theme.css" screen;'

    const document: SourceDocument = {
      uri: 'file:///Card.vue',
      languageId: 'vue',
      content: `${prefix}${content}\n</style>`,
    }

    const fragment: SourceDocument = {
      uri: 'deansu-embedded:example',
      languageId: 'css',
      content,
    }

    const original = createSourceLocationResolver(document)
    const local = createSourceLocationResolver(fragment)
    const offset = prefix.length

    const block: EmbeddedStyleBlock = {
      languageId: 'css',
      location: original(offset, offset + content.length),
      scopes: [
        {
          kind: 'component',
          owner: original(0, document.content.length),
        },
      ],
    }

    const result: StylingAnalysisResult = {
      documentUri: fragment.uri,
      status: 'complete',
      diagnostics: [],
      rules: [],
      classDefinitions: [],
      imports: [
        {
          specifier: './theme.css',
          location: local(0, content.length),
          specifierLocation: local(8, 21),
          modifiers: 'screen',
          placement: 'leading',
        },
      ],
    }

    const projected = projectEmbeddedStylingResult(document, fragment, block, result)

    expect(projected.imports).toEqual([
      {
        specifier: './theme.css',
        location: original(offset, offset + content.length),
        specifierLocation: original(offset + 8, offset + 21),
        modifiers: 'screen',
        placement: 'leading',
      },
    ])

    const location = projected.imports?.[0]?.specifierLocation

    expect(location?.uri).toBe(document.uri)
    expect(document.content.slice(location?.range.start.offset, location?.range.end.offset)).toBe(
      '"./theme.css"',
    )

    expect(Object.isFrozen(projected.imports)).toBe(true)
    expect(Object.isFrozen(projected.imports?.[0])).toBe(true)
  })
})

describe('Decoded embedded stylesheet projection', () => {
  function createMappedFixture(content: string) {
    const prefix = '@Component({ styles: ["'
    const escapeOffset = 2
    const escaped = String.raw`\u0061`
    const expansion = escaped.length - 1

    const authored = content.slice(0, escapeOffset) + escaped + content.slice(escapeOffset + 1)

    const document: SourceDocument = {
      uri: 'file:///card.component.ts',
      languageId: 'typescript',
      content: prefix + authored + '"] })\nclass Card {}',
    }

    const resolve = createSourceLocationResolver(document)

    const block: EmbeddedStyleBlock = {
      languageId: 'css',
      location: resolve(prefix.length, prefix.length + authored.length),
      component: resolve(0, document.content.length),
      mappedContent: {
        value: content,
        ranges: Array.from({ length: content.length }, (_, index) => ({
          startOffset: index + (index > escapeOffset ? expansion : 0),
          endOffset: index + 1 + (index >= escapeOffset ? expansion : 0),
        })),
      },
      scopes: [{ kind: 'unknown' }],
    }

    return {
      document,
      block,
      original: (start: number, end: number) => resolve(prefix.length + start, prefix.length + end),
    }
  }

  it('projects nested styling findings through decoded source mappings', () => {
    const { fragment, result } = createFixture()
    const { document, block, original } = createMappedFixture(fragment.content)

    const projected = projectEmbeddedStylingResult(document, fragment, block, result)

    expect(projected.documentUri).toBe(document.uri)
    expect(projected.status).toBe('complete')

    expect(projected.rules[0]?.selectors[0]?.text).toBe('.card')
    expect(projected.rules[0]?.selectors[0]?.location).toEqual(original(0, 10))
    expect(projected.rules[0]?.location).toEqual(original(0, fragment.content.length + 5))

    expect(projected.rules[0]?.declarations[0]?.location).toEqual(original(13, 26))
    expect(projected.rules[0]?.declarations[0]?.propertyLocation).toEqual(original(13, 20))
    expect(projected.rules[0]?.declarations[0]?.valueLocation).toEqual(original(22, 25))

    expect(projected.customProperties?.definitions[0]?.location).toEqual(original(13, 20))
    expect(projected.customProperties?.references[0]?.location).toEqual(original(38, 45))
    expect(projected.customProperties?.references[0]?.functionLocation).toEqual(original(34, 46))

    expect(projected.rules[0]?.scopes).toEqual([{ kind: 'unknown' }])
    expect(projected.rules[0]?.provenance).toEqual({ kind: 'authored' })
    expect(projected.classDefinitions[0]?.provenance).toEqual({
      kind: 'authored',
    })
  })

  it('projects decoded stylesheet import specifiers into authored source', () => {
    const content = '@import "./theme.css" screen;'
    const specifier = '"./theme.css"'
    const start = content.indexOf(specifier)
    const escapeOffset = content.indexOf('t', start)
    const escaped = String.raw`\u0074`
    const expansion = escaped.length - 1

    const authored = content.slice(0, escapeOffset) + escaped + content.slice(escapeOffset + 1)

    const document: SourceDocument = {
      uri: 'file:///card.component.ts',
      languageId: 'typescript',
      content: authored,
    }

    const fragment: SourceDocument = {
      uri: 'deansu-embedded:example',
      languageId: 'css',
      content,
    }

    const original = createSourceLocationResolver(document)
    const local = createSourceLocationResolver(fragment)

    const block: EmbeddedStyleBlock = {
      languageId: 'css',
      location: original(0, authored.length),
      mappedContent: {
        value: content,
        ranges: Array.from({ length: content.length }, (_, index) => ({
          startOffset: index + (index > escapeOffset ? expansion : 0),
          endOffset: index + 1 + (index >= escapeOffset ? expansion : 0),
        })),
      },
      scopes: [{ kind: 'unknown' }],
    }

    const result: StylingAnalysisResult = {
      documentUri: fragment.uri,
      status: 'complete',
      diagnostics: [],
      rules: [],
      classDefinitions: [],
      imports: [
        {
          specifier: './theme.css',
          location: local(0, content.length),
          specifierLocation: local(start, start + specifier.length),
          modifiers: 'screen',
          placement: 'leading',
        },
      ],
    }

    const projected = projectEmbeddedStylingResult(document, fragment, block, result)

    expect(projected.imports).toEqual([
      {
        specifier: './theme.css',
        location: original(0, authored.length),
        specifierLocation: original(start, start + specifier.length + expansion),
        modifiers: 'screen',
        placement: 'leading',
      },
    ])

    const location = projected.imports?.[0]?.specifierLocation

    expect(document.content.slice(location?.range.start.offset, location?.range.end.offset)).toBe(
      String.raw`"./\u0074heme.css"`,
    )
  })
})
