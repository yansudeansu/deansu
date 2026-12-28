import { describe, expect, it } from 'vitest'
import { cssAdapter } from '../src/index.js'

describe('implicit nesting analysis', () => {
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
