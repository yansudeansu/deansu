import { describe, expect, it } from 'vitest'
import { svelteAdapter } from '../src/adapter.js'

async function analyze(content: string) {
  const result = await svelteAdapter.analyze({
    uri: 'file:///Card.svelte',
    languageId: 'svelte',
    content,
  })

  expect(result.status).not.toBe('failed')
  return result.inlineStyles
}

describe('Svelte inline styling evidence', () => {
  it('preserves authored CSS content', async () => {
    const [style] = (await analyze('<div style="color: &#114;ed"></div>')) ?? []

    expect(style?.content?.mappedContent?.value).toBe('color: red')
    expect(style?.entries).toEqual([])
  })

  it('preserves literal bound string content', async () => {
    const [style] = (await analyze(`<div style={"color: red"}></div>`)) ?? []

    expect(style?.content?.mappedContent?.value).toBe('color: red')
  })

  it.each([
    ['style:color="red"', 'color', 'red'],
    ['style:width={"8px"}', 'width', '8px'],
    ['style:opacity={0.5}', 'opacity', '0.5'],
    ['style:--Size={"8px"}', '--Size', '8px'],
  ])('normalizes supported directive %s', async (attribute, property, value) => {
    const [style] = (await analyze(`<div ${attribute}></div>`)) ?? []

    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [{ property, value }],
    })
  })

  it('retains unresolved style directive expressions', async () => {
    const [style] = (await analyze('<div style:color={themeColor}></div>')) ?? []

    expect(style?.entries[0]).toMatchObject({
      kind: 'unresolved',
      property: 'color',
    })
    expect(style?.declarationInputs?.complete).toBe(false)
  })

  it('preserves explicit directive importance', async () => {
    const [style] = (await analyze('<div style:color|important="red"></div>')) ?? []

    expect(style?.declarationInputs).toMatchObject({
      complete: true,
      declarations: [{ property: 'color', value: 'red', important: true }],
    })
  })

  it('preserves uncertainty for unresolved important directives', async () => {
    const [style] = (await analyze('<div style:color|important={themeColor}></div>')) ?? []

    expect(style?.entries[0]).toMatchObject({
      kind: 'unresolved',
      property: 'color',
    })
    expect(style?.declarationInputs).toMatchObject({
      complete: false,
      declarations: [],
    })
  })

  it('retains explicit importance alongside competing styling assignments', async () => {
    const styles = await analyze('<div style="color: red" style:color|important="blue"></div>')

    expect(styles).toHaveLength(2)
    expect(styles?.[1]?.declarationInputs).toMatchObject({
      complete: false,
      declarations: [{ property: 'color', value: 'blue', important: true }],
    })
  })

  it('does not treat authored attribute order as resolved directive precedence', async () => {
    const styles = await analyze('<div style="color: red" style:color="blue"></div>')

    expect(styles).toHaveLength(2)
    expect(styles?.[0]?.entries).toHaveLength(1)
    expect(styles?.[1]?.declarationInputs?.complete).toBe(false)
  })

  it('retains uncertain spread attributes', async () => {
    const [style] = (await analyze('<div {...attributes}></div>')) ?? []

    expect(style?.entries[0]?.kind).toBe('unresolved')
  })

  it('does not invent styles for a known unrelated spread', async () => {
    expect(await analyze(`<div {...{ title: 'Card' }}></div>`)).toEqual([])
  })

  it('does not assume component style semantics', async () => {
    const [style] = (await analyze('<Card style="color: red" />')) ?? []

    expect(style?.content).toBeUndefined()
    expect(style?.entries[0]?.kind).toBe('unresolved')
  })

  it('preserves styles in conditional authored templates', async () => {
    const styles = await analyze('{#if visible}<p style="color: red"></p>{/if}')

    expect(styles).toHaveLength(1)
    expect(styles?.[0]?.content).toBeDefined()
  })

  it('preserves separate element attachments', async () => {
    const styles = await analyze('<p style="color: red"></p><p style="color: blue"></p>')

    expect(styles).toHaveLength(2)
    expect(styles?.[0]?.element).not.toEqual(styles?.[1]?.element)
  })
})
