import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createCssAdapter, cssAdapter } from '../src/adapter.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  }
}

const configuredAdapter = createCssAdapter({
  selectorArgumentPseudos: ['deep', 'global', 'v-deep', 'v-global', 'v-slotted'],
})

describe('configurable selector grammar', () => {
  it.each([
    [':deep(.label)', ['label']],
    [':global(.theme)', ['theme']],
    [':slotted(.item)', ['item']],
    ['::v-deep(.label)', ['label']],
    ['::v-global(.theme)', ['theme']],
    ['::v-slotted(.item)', ['item']],
    ['.card :deep(.label > .icon)', ['card', 'label', 'icon']],
    [':deep(.label, .icon)', ['label', 'icon']],
    [':deep(:is(.card, .label))', ['card', 'label']],
    [':DEEP(.label)', ['label']],
  ])('discovers classes in %s', async (selector, expected) => {
    const document = createDocument(`${selector} { color: red; }`)
    const result = await configuredAdapter.analyze(document)

    expect(result.status).not.toBe('failed')
    expect(result.classDefinitions.map(({ name }) => name)).toEqual(expected)
    expect(result.rules[0]?.selectors[0]?.text).toBe(selector)

    expect(
      result.classDefinitions.map(({ location }) =>
        document.content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual(expected.map((name) => `.${name}`))
  })

  it('preserves original multiline source locations', async () => {
    const document = createDocument('/* 🎨 */\r\n.card :deep(\r\n  .label\r\n) { color: red; }')

    const result = await configuredAdapter.analyze(document)

    expect(
      result.classDefinitions.map(({ name, location }) => ({
        name,
        location,
      })),
    ).toEqual([
      {
        name: 'card',
        location: {
          uri: document.uri,
          range: {
            start: { line: 1, column: 0, offset: 10 },
            end: { line: 1, column: 5, offset: 15 },
          },
        },
      },
      {
        name: 'label',
        location: {
          uri: document.uri,
          range: {
            start: { line: 2, column: 2, offset: 26 },
            end: { line: 2, column: 8, offset: 32 },
          },
        },
      },
    ])
  })

  it('discovers nested pseudo-selectors and attributes', async () => {
    const document = createDocument(':deep(.label[data-state="active"]:hover) { color: red; }')

    const result = await configuredAdapter.analyze(document)
    const selector = result.rules[0]?.selectors[0]

    expect(selector?.pseudos?.map(({ name }) => name)).toEqual(['deep', 'hover'])

    expect(selector?.attributes).toEqual([
      expect.objectContaining({
        name: 'data-state',
        matcher: '=',
        value: '"active"',
        flags: null,
      }),
    ])
  })

  it('does not interpret unknown functional arguments', async () => {
    const document = createDocument(':custom(.unknown) { color: red; }')

    const result = await configuredAdapter.analyze(document)

    expect(result.classDefinitions).toEqual([])
    expect(result.rules[0]?.selectors[0]?.pseudos?.[0]?.argument?.text).toBe('.unknown')
  })

  it('isolates grammar configuration between adapter instances', async () => {
    const document = createDocument(':deep(.label), :custom(.item) { color: red; }')

    const customAdapter = createCssAdapter({
      selectorArgumentPseudos: ['custom'],
    })

    const configured = await configuredAdapter.analyze(document)
    const custom = await customAdapter.analyze(document)
    const standard = await cssAdapter.analyze(document)
    const empty = await createCssAdapter({
      selectorArgumentPseudos: [],
    }).analyze(document)

    expect(configured.classDefinitions.map(({ name }) => name)).toEqual(['label'])

    expect(custom.classDefinitions.map(({ name }) => name)).toEqual(['item'])

    expect(standard.classDefinitions).toEqual([])
    expect(empty).toEqual(standard)
  })

  it('normalizes configured pseudo-selector names', async () => {
    const adapter = createCssAdapter({
      selectorArgumentPseudos: ['DEEP', 'deep'],
    })

    const result = await adapter.analyze(createDocument(':deep(.label) { color: red; }'))

    expect(result.classDefinitions.map(({ name }) => name)).toEqual(['label'])
  })

  it('preserves existing CSS grammar handlers', async () => {
    const adapter = createCssAdapter({
      selectorArgumentPseudos: ['is', 'nth-child', 'slotted'],
    })

    const document = createDocument(
      ':is(.card, .link), :nth-child(2n of .item), ::slotted(.label) { color: red; }',
    )

    expect(await adapter.analyze(document)).toEqual(await cssAdapter.analyze(document))
  })

  it('does not infer specificity or matching semantics from extended grammar', async () => {
    const adapter = createCssAdapter({
      selectorArgumentPseudos: ['deep'],
      includeSelectorPatterns: true,
    })

    const result = await adapter.analyze(createDocument('.card :deep(.label) { color: red; }'))

    const selector = result.rules[0]?.selectors[0]

    expect(selector).toBeDefined()
    expect(selector?.specificity).toBeUndefined()
    expect(selector?.subject).toBeUndefined()
    expect(selector?.pattern).toBeUndefined()
  })

  it('preserves empty arguments without inventing class definitions', async () => {
    const result = await configuredAdapter.analyze(createDocument(':deep() { color: red; }'))

    expect(result.classDefinitions).toEqual([])
    expect(result.rules[0]?.selectors[0]?.pseudos?.[0]?.argument?.text).toBe('')
  })

  it('reports malformed configured selector arguments', async () => {
    const result = await configuredAdapter.analyze(
      createDocument(':deep(.label >) { color: red; }'),
    )

    expect(result.status).not.toBe('complete')
    expect(result.diagnostics.length).toBeGreaterThan(0)
  })

  it('preserves escaped pseudo names without inventing parsed arguments', async () => {
    const result = await configuredAdapter.analyze(
      createDocument(String.raw`:\64 eep(.label) { color: red; }`),
    )

    expect(result.classDefinitions).toEqual([])
    expect(result.rules[0]?.selectors[0]?.pseudos?.[0]).toMatchObject({
      name: 'deep',
      argument: { text: '.label' },
    })
  })
})
