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
  it('projects and freezes normalized selector constraint locations', () => {
    const { document, fragment, block, result, local, original, offset } = createFixture()

    const rule = result.rules[0]
    const selector = rule?.selectors[0]

    if (!rule || !selector) {
      throw new Error('Expected a selector')
    }

    const location = local(0, 5)
    const pattern = [
      {
        combinator: null,
        location,
        tests: [{ kind: 'class', name: 'card', location }],
      },
    ] as const

    const projected = projectEmbeddedStylingResult(document, fragment, block, {
      ...result,
      rules: [{ ...rule, selectors: [{ ...selector, pattern }] }],
    })

    const compound = projected.rules[0]?.selectors[0]?.pattern?.[0]
    const test = compound?.tests[0]
    const expected = original(offset, offset + 5)

    expect(compound?.location).toEqual(expected)
    expect(test?.location).toEqual(expected)
    expect(test?.location).not.toBe(location)
    expect(Object.isFrozen(test?.location)).toBe(true)
    expect(Object.isFrozen(test?.location?.range)).toBe(true)
    expect(Object.isFrozen(test?.location?.range.start)).toBe(true)
    expect(Object.isFrozen(location)).toBe(false)
    expect(location.uri).toBe(fragment.uri)
  })

  it.each(['functional', 'structural'] as const)(
    'recursively projects %s selector constraint locations',
    (kind) => {
      const { document, fragment, block, result, local, original, offset } = createFixture()

      const rule = result.rules[0]
      const selector = rule?.selectors[0]

      if (!rule || !selector) {
        throw new Error('Expected a selector')
      }

      const leaf = {
        kind: 'class' as const,
        name: 'card',
        location: local(1, 5),
      }

      const leafPattern = [
        {
          combinator: null,
          location: local(1, 5),
          tests: [leaf],
        },
      ]

      const functional = {
        kind: 'functional' as const,
        name: 'not' as const,
        location: local(0, 5),
        selectors: [leafPattern],
      }

      const filteredPattern = [
        {
          combinator: null,
          location: local(0, 5),
          tests: [functional],
        },
      ]

      const structural = {
        kind: 'structural' as const,
        location: local(0, 5),
        selection: {
          kind: 'filtered' as const,
          selectors: [filteredPattern],
        },
        constraint: {
          kind: 'position' as const,
          direction: 'forward' as const,
          a: 2,
          b: 0,
        },
      }

      const test = kind === 'functional' ? functional : structural

      const pattern = [
        {
          combinator: null,
          location: local(0, 5),
          tests: [test],
        },
      ]

      const input = {
        ...result,
        rules: [{ ...rule, selectors: [{ ...selector, pattern }] }],
      }

      const before = JSON.stringify(input)

      const projected = projectEmbeddedStylingResult(document, fragment, block, input)

      const compound = projected.rules[0]?.selectors[0]?.pattern?.[0]
      const outer = compound?.tests[0]

      expect(compound?.location).toEqual(original(offset, offset + 5))
      expect(outer?.location).toEqual(original(offset, offset + 5))

      if (!outer) {
        throw new Error('Expected a projected selector constraint')
      }

      const nested =
        outer.kind === 'structural' && outer.selection.kind === 'filtered'
          ? outer.selection.selectors[0]?.[0]?.tests[0]
          : outer

      if (nested?.kind !== 'functional') {
        throw new Error('Expected a nested functional constraint')
      }

      const nestedCompound = nested.selectors[0]?.[0]
      const nestedLeaf = nestedCompound?.tests[0]

      expect(nested.location).toEqual(original(offset, offset + 5))
      expect(nestedCompound?.location).toEqual(original(offset + 1, offset + 5))
      expect(nestedLeaf?.location).toEqual(original(offset + 1, offset + 5))
      expect(nestedLeaf?.location).not.toBe(leaf.location)

      expect(Object.isFrozen(nested.selectors)).toBe(true)
      expect(Object.isFrozen(nestedCompound)).toBe(true)
      expect(Object.isFrozen(nestedLeaf)).toBe(true)
      expect(Object.isFrozen(nestedLeaf?.location?.range.start)).toBe(true)

      expect(JSON.stringify(input)).toBe(before)
      expect(Object.isFrozen(leaf)).toBe(false)
      expect(Object.isFrozen(leaf.location)).toBe(false)
      expect(leaf.location.uri).toBe(fragment.uri)
    },
  )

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

  it('projects normalized constraints through decoded source mappings', () => {
    const { fragment, result, local } = createFixture()
    const { document, block, original } = createMappedFixture(fragment.content)

    const rule = result.rules[0]
    const selector = rule?.selectors[0]

    if (!rule || !selector) {
      throw new Error('Expected a selector')
    }

    const location = local(0, 5)

    const projected = projectEmbeddedStylingResult(document, fragment, block, {
      ...result,
      rules: [
        {
          ...rule,
          selectors: [
            {
              ...selector,
              pattern: [
                {
                  combinator: null,
                  location,
                  tests: [{ kind: 'class', name: 'card', location }],
                },
              ],
            },
          ],
        },
      ],
    })

    const compound = projected.rules[0]?.selectors[0]?.pattern?.[0]

    expect(compound?.location).toEqual(original(0, 10))
    expect(compound?.tests[0]?.location).toEqual(original(0, 10))
    expect(
      document.content.slice(
        compound?.location?.range.start.offset,
        compound?.location?.range.end.offset,
      ),
    ).toBe(String.raw`.c\u0061rd`)
  })

  it('recursively projects decoded selector and combinator locations', () => {
    const { fragment: baseFragment, result } = createFixture()

    const selectorText = '.card:nth-child(2 of .card > :not(.hidden))'

    const fragment = {
      ...baseFragment,
      content: `${selectorText} { color: red; }`,
    }

    const { document, block, original } = createMappedFixture(fragment.content)
    const local = createSourceLocationResolver(fragment)

    const rule = result.rules[0]
    const selector = rule?.selectors[0]

    if (!rule || !selector) {
      throw new Error('Expected a selector')
    }

    const nestedStart = selectorText.indexOf('.card', 5)
    const combinatorStart = selectorText.indexOf('>')
    const functionalStart = selectorText.indexOf(':not')
    const leafStart = selectorText.indexOf('.hidden')

    const pattern = [
      {
        combinator: null,
        location: local(0, selectorText.length),
        tests: [
          {
            kind: 'class',
            name: 'card',
            location: local(0, 5),
          },
          {
            kind: 'structural',
            location: local(5, selectorText.length),
            constraint: {
              kind: 'position',
              direction: 'forward',
              a: 0,
              b: 2,
            },
            selection: {
              kind: 'filtered',
              selectors: [
                [
                  {
                    combinator: null,
                    location: local(nestedStart, nestedStart + 5),
                    tests: [
                      {
                        kind: 'class',
                        name: 'card',
                        location: local(nestedStart, nestedStart + 5),
                      },
                    ],
                  },
                  {
                    combinator: 'child',
                    combinatorLocation: local(combinatorStart, combinatorStart + 1),
                    location: local(functionalStart, selectorText.length - 1),
                    tests: [
                      {
                        kind: 'functional',
                        name: 'not',
                        location: local(functionalStart, selectorText.length - 1),
                        selectors: [
                          [
                            {
                              combinator: null,
                              location: local(leafStart, leafStart + 7),
                              tests: [
                                {
                                  kind: 'class',
                                  name: 'hidden',
                                  location: local(leafStart, leafStart + 7),
                                },
                              ],
                            },
                          ],
                        ],
                      },
                    ],
                  },
                ],
              ],
            },
          },
        ],
      },
    ] as const

    const projected = projectEmbeddedStylingResult(document, fragment, block, {
      documentUri: fragment.uri,
      status: 'complete',
      diagnostics: [],
      classDefinitions: [],
      rules: [
        {
          ...rule,
          location: local(0, fragment.content.length),
          declarations: [],
          selectors: [
            {
              ...selector,
              text: selectorText,
              location: local(0, selectorText.length),
              pattern,
            },
          ],
        },
      ],
    })

    const compound = projected.rules[0]?.selectors[0]?.pattern?.[0]
    const structural = compound?.tests[1]

    expect(compound?.location).toEqual(original(0, selectorText.length + 5))
    expect(compound?.tests[0]?.location).toEqual(original(0, 10))

    if (structural?.kind !== 'structural' || structural.selection.kind !== 'filtered') {
      throw new Error('Expected a filtered structural selector')
    }

    const filtered = structural.selection.selectors[0]
    const child = filtered?.[1]
    const functional = child?.tests[0]

    expect(structural.location).toEqual(original(10, selectorText.length + 5))

    expect(filtered?.[0]?.location).toEqual(original(nestedStart + 5, nestedStart + 10))

    expect(child?.combinatorLocation).toEqual(original(combinatorStart + 5, combinatorStart + 6))

    expect(child?.location).toEqual(original(functionalStart + 5, selectorText.length + 4))

    if (functional?.kind !== 'functional') {
      throw new Error('Expected a functional selector')
    }

    const leaf = functional.selectors[0]?.[0]?.tests[0]

    expect(functional.location).toEqual(child?.location)
    expect(leaf?.location).toEqual(original(leafStart + 5, leafStart + 12))

    expect(
      document.content.slice(leaf?.location?.range.start.offset, leaf?.location?.range.end.offset),
    ).toBe('.hidden')

    expect(Object.isFrozen(child?.combinatorLocation?.range)).toBe(true)
    expect(Object.isFrozen(leaf?.location?.range.start)).toBe(true)
  })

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
