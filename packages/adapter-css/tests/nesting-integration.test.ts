import type { SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createCssAdapter, cssAdapter } from '../src/index.js'

describe('implicit nesting analysis', () => {
  const adapter = createCssAdapter({ includeSelectorPatterns: true })

  it('connects enclosing selector patterns to nested selectors', async () => {
    const content = `
      .card, #featured {
        color: red;

        & > .title {
          color: blue;

          .icon {
            display: block;
          }
        }
      }
    `

    const result = await adapter.analyze({
      uri: 'file:///styles.css',
      languageId: 'css',
      content,
    })

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    const [parent, nested, descendant] = result.rules
    const parentPatterns = parent?.selectors.map((selector) => selector.pattern)
    const nestedSelector = nested?.selectors[0]

    expect(parentPatterns).toHaveLength(2)
    expect(parentPatterns?.every((pattern) => pattern !== undefined)).toBe(true)

    expect(nestedSelector).toMatchObject({
      text: '& > .title',
      specificity: [1, 1, 0],
      provenance: { kind: 'authored' },
      pattern: [
        {
          combinator: null,
          tests: [{ kind: 'functional', name: 'is', selectors: parentPatterns }],
        },
        {
          combinator: 'child',
          tests: [{ kind: 'class', name: 'title' }],
        },
      ],
    })

    expect(descendant?.selectors[0]).toMatchObject({
      text: '.icon',
      specificity: [1, 2, 0],
      pattern: [
        {
          combinator: null,
          tests: [
            {
              kind: 'functional',
              name: 'is',
              selectors: [nestedSelector?.pattern],
            },
          ],
        },
        {
          combinator: 'descendant',
          tests: [{ kind: 'class', name: 'icon' }],
        },
      ],
    })
  })

  it('preserves explicit and implicit nested selector source locations', async () => {
    const content = `
      .card {
        & > .title {
          color: red;
        }

        .label {
          color: blue;
        }

        > .icon {
          display: block;
        }
      }
    `

    const uri = 'file:///styles.css'
    const result = await adapter.analyze({
      uri,
      languageId: 'css',
      content,
    })

    expect(result.status).toBe('complete')

    const explicit = result.rules.find((rule) => rule.selectors[0]?.text === '& > .title')
      ?.selectors[0]?.pattern
    const implicit = result.rules.find((rule) => rule.selectors[0]?.text === '.label')?.selectors[0]
      ?.pattern
    const relative = result.rules.find((rule) => rule.selectors[0]?.text === '> .icon')
      ?.selectors[0]?.pattern

    const explicitParent = explicit?.[0]?.tests[0]
    const implicitParent = implicit?.[0]?.tests[0]
    const relativeParent = relative?.[0]?.tests[0]

    if (
      explicitParent?.kind !== 'functional' ||
      implicitParent?.kind !== 'functional' ||
      relativeParent?.kind !== 'functional'
    ) {
      throw new Error('Expected normalized nesting constraints')
    }

    function text(location: SourceLocation | undefined) {
      if (!location) {
        throw new Error('Expected a source location')
      }

      expect(location.uri).toBe(uri)

      return content.slice(location.range.start.offset, location.range.end.offset)
    }

    expect(text(explicitParent.location)).toBe('&')
    expect(text(explicit?.[0]?.location)).toBe('&')
    expect(text(explicit?.[1]?.combinatorLocation)).toBe('>')
    expect(text(explicit?.[1]?.tests[0]?.location)).toBe('.title')
    expect(text(explicitParent.selectors[0]?.[0]?.tests[0]?.location)).toBe('.card')

    expect(implicitParent).not.toHaveProperty('location')
    expect(implicit?.[0]).not.toHaveProperty('location')
    expect(implicit?.[1]).not.toHaveProperty('combinatorLocation')
    expect(text(implicit?.[1]?.tests[0]?.location)).toBe('.label')
    expect(text(implicitParent.selectors[0]?.[0]?.tests[0]?.location)).toBe('.card')

    expect(relativeParent).not.toHaveProperty('location')
    expect(relative?.[0]).not.toHaveProperty('location')
    expect(text(relative?.[1]?.combinatorLocation)).toBe('>')
    expect(text(relative?.[1]?.tests[0]?.location)).toBe('.icon')
    expect(text(relativeParent.selectors[0]?.[0]?.tests[0]?.location)).toBe('.card')
  })

  it('preserves uncertainty for unsupported enclosing selector alternatives', async () => {
    const content = `
      .card, .panel:focus {
        color: red;

        & > .title {
          color: blue;
        }
      }
    `

    const result = await adapter.analyze({
      uri: 'file:///styles.css',
      languageId: 'css',
      content,
    })

    expect(result.status).toBe('complete')

    const [parent, nested] = result.rules

    expect(parent?.selectors[0]?.pattern).toBeDefined()
    expect(parent?.selectors[1]).not.toHaveProperty('pattern')

    expect(nested?.selectors[0]).toMatchObject({
      text: '& > .title',
      specificity: [0, 3, 0],
    })
    expect(nested?.selectors[0]).not.toHaveProperty('pattern')
  })

  it('preserves authored selectors and inherited declarations', async () => {
    const content = `
      .card {
        color: red;

        .label {
          color: blue;

          .icon {
            display: block;
          }
        }

        padding: 1rem;
      }
    `

    const result = await cssAdapter.analyze({
      uri: 'file:///styles.css',
      languageId: 'css',
      content,
    })

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(
      result.rules.map((rule) => ({
        selectors: rule.selectors.map((selector) => selector.text),
        specificity: rule.selectors.map((selector) => selector.specificity),
        origin: rule.selectorOrigin,
        nestingDepth: rule.nesting?.length ?? 0,
      })),
    ).toEqual([
      {
        selectors: ['.card'],
        specificity: [[0, 1, 0]],
        origin: 'authored',
        nestingDepth: 0,
      },
      {
        selectors: ['.label'],
        specificity: [[0, 2, 0]],
        origin: 'authored',
        nestingDepth: 1,
      },
      {
        selectors: ['.icon'],
        specificity: [[0, 3, 0]],
        origin: 'authored',
        nestingDepth: 2,
      },
      {
        selectors: ['.card'],
        specificity: [[0, 1, 0]],
        origin: 'inherited',
        nestingDepth: 1,
      },
    ])

    expect(
      result.rules.map((rule) => rule.declarations.map((declaration) => declaration.property)),
    ).toEqual([['color'], ['color'], ['display'], ['padding']])

    expect(result.classDefinitions.map((definition) => definition.name)).toEqual([
      'card',
      'label',
      'icon',
    ])

    for (const definition of result.classDefinitions) {
      const { start, end } = definition.location.range

      expect(definition.location.uri).toBe('file:///styles.css')
      expect(content.slice(start.offset, end.offset)).toBe(`.${definition.name}`)
      expect(definition.provenance.kind).toBe('authored')
    }

    for (const rule of result.rules) {
      for (const selector of rule.selectors) {
        const { start, end } = selector.location.range

        expect(content.slice(start.offset, end.offset)).toBe(selector.text)
      }
    }
  })
})
